import { NextResponse } from "next/server";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import { buildLoginSecurityMeta } from "@/lib/auth/login-meta";
import { findActiveAdminBySso } from "@/lib/auth/oauth";
import { createAdminSession, getRequestMeta } from "@/lib/auth/session";
import { getResolvedFraudDefense, isIpBlocked } from "@/lib/cms/fraud-defense";
import { getResolvedIntegrations } from "@/lib/cms/integrations";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";

const oneTapSchema = z.object({
  credential: z
    .string()
    .trim()
    .min(20, "Token kredensial Google One Tap tidak valid.")
    .max(4096),
});

interface GoogleTokenInfoResponse {
  aud?: string;
  iss?: string;
  email?: string;
  email_verified?: string | boolean;
  exp?: string;
  error_description?: string;
}

export async function POST(request: Request) {
  const startedAtMs = Date.now();

  if (!appEnv.DATABASE_URL) {
    return NextResponse.json(
      { error: "Database belum dikonfigurasi." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan Google One Tap tidak valid." },
      { status: 400 }
    );
  }

  const parsed = oneTapSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Token tidak valid." },
      { status: 400 }
    );
  }

  try {
    const { ipAddress, userAgent } = await getRequestMeta();
    const [integrations, fraud] = await Promise.all([
      getResolvedIntegrations(),
      getResolvedFraudDefense(),
    ]);

    if (fraud.enabled && isIpBlocked(ipAddress, fraud.blockedIps)) {
      return NextResponse.json(
        { error: "Akses login dari alamat IP ini diblokir oleh Fraud Defense." },
        { status: 403 }
      );
    }

    const google = integrations.googleOauth;
    if (!google.enabled || !google.clientId) {
      return NextResponse.json(
        { error: "Google OAuth / One Tap belum diaktifkan di pengaturan sistem." },
        { status: 400 }
      );
    }

    // Verifikasi ID Token secara resmi ke Google OAuth2 TokenInfo endpoint
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(
        parsed.data.credential
      )}`,
      { cache: "no-store" }
    );

    if (!verifyRes.ok) {
      return NextResponse.json(
        { error: "Token Google One Tap tidak valid atau sudah kedaluwarsa." },
        { status: 401 }
      );
    }

    const info = (await verifyRes.json()) as GoogleTokenInfoResponse;
    const validIssuer =
      info.iss === "https://accounts.google.com" ||
      info.iss === "accounts.google.com";
    const emailVerified =
      info.email_verified === true || info.email_verified === "true";
    const expMs = Number(info.exp) * 1000;

    if (
      !validIssuer ||
      info.aud !== google.clientId ||
      !info.email ||
      !emailVerified ||
      !Number.isFinite(expMs) ||
      expMs <= Date.now()
    ) {
      return NextResponse.json(
        {
          error:
            "Verifikasi identitas Google One Tap gagal (audience/email tidak cocok).",
        },
        { status: 401 }
      );
    }

    if (
      google.allowedDomain &&
      !info.email
        .toLowerCase()
        .endsWith(`@${google.allowedDomain.toLowerCase()}`)
    ) {
      return NextResponse.json(
        {
          error: `Hanya domain @${google.allowedDomain} yang diizinkan login Google One Tap.`,
        },
        { status: 403 }
      );
    }

    const matchedUser = await findActiveAdminBySso({
      provider: "google",
      identifier: info.email,
    });

    if (!matchedUser) {
      const meta = buildLoginSecurityMeta({
        headers: request.headers,
        ipAddress,
        userAgent,
        identifierAttempted: `google-onetap:${info.email}`,
        captchaMode: "manual",
        captchaPassed: true,
        failureReason: "user_not_found",
        recentFailedAttempts15m: 0,
        isNewIpForUser: null,
        isNewDeviceForUser: null,
        startedAtMs,
      });
      await logAuditEvent({
        category: "auth",
        level: "security",
        module: "auth",
        action: "oauth_login_failed",
        details: `Login Google One Tap ditolak untuk ${info.email} (belum ditautkan di Profil Admin atau akun nonaktif).`,
        ipAddress,
        userAgent,
        meta: meta as unknown as Record<string, unknown>,
      });

      return NextResponse.json(
        {
          error: `Akun Google (${info.email}) belum ditautkan/diaktifkan pada Profil Admin atau akun sedang nonaktif.`,
        },
        { status: 403 }
      );
    }

    const db = getDb();
    await db.adminUser.update({
      where: { id: matchedUser.id },
      data: { lastLoginAt: new Date() },
    });

    await createAdminSession(matchedUser.id);

    const meta = buildLoginSecurityMeta({
      headers: request.headers,
      ipAddress,
      userAgent,
      identifierAttempted: `google-onetap:${info.email}`,
      captchaMode: "manual",
      captchaPassed: true,
      failureReason: null,
      recentFailedAttempts15m: 0,
      isNewIpForUser: null,
      isNewDeviceForUser: null,
      startedAtMs,
    });

    await logAuditEvent({
      category: "auth",
      level: "info",
      module: "auth",
      action: "login_success",
      details: `Login Google One Tap berhasil oleh @${matchedUser.username} (${info.email}) [${meta.client.browser}/${meta.client.os}]`,
      actorId: matchedUser.id,
      ipAddress,
      userAgent,
      meta: meta as unknown as Record<string, unknown>,
    });

    return NextResponse.json({
      ok: true,
      user: {
        id: matchedUser.id,
        name: matchedUser.name,
        username: matchedUser.username,
        email: matchedUser.email,
      },
    });
  } catch (err) {
    console.error("[google_one_tap] error:", err);
    return NextResponse.json(
      { error: "Terjadi gangguan saat memverifikasi Google One Tap." },
      { status: 500 }
    );
  }
}
