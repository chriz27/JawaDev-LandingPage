import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { logAuditEvent } from "@/lib/audit";
import { buildLoginSecurityMeta } from "@/lib/auth/login-meta";
import type { AdminSecurityPrefs } from "@/lib/auth/security-prefs";
import { createAdminSession, getRequestMeta } from "@/lib/auth/session";
import { getResolvedFraudDefense, isIpBlocked } from "@/lib/cms/fraud-defense";
import { getDb } from "@/lib/db";

export type OAuthProvider = "google" | "github";

export const OAUTH_STATE_COOKIE = "jawadev_oauth_state";
const OAUTH_STATE_TTL_SECONDS = 600; // 10 menit

/**
 * Mendeteksi origin publik secara otomatis dari proxy header (ngrok, Cloudflare Tunnel, Vercel)
 * atau request URL lokal.
 */
export function resolveOAuthBaseUrl(request: Request): string {
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();

  if (forwardedHost) {
    const proto = forwardedProto === "http" ? "http" : "https";
    return `${proto}://${forwardedHost}`.replace(/\/+$/, "");
  }

  try {
    const url = new URL(request.url);
    return url.origin.replace(/\/+$/, "");
  } catch {
    return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
      /\/+$/,
      ""
    );
  }
}

export function createOAuthStateToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

export function buildOAuthStateCookieValue(
  provider: OAuthProvider,
  state: string
): string {
  return `${provider}:${state}`;
}

export function verifyOAuthStateCookie(
  cookieVal: string | undefined,
  provider: OAuthProvider,
  returnedState: string | null
): boolean {
  if (!cookieVal || !returnedState) return false;
  const expected = buildOAuthStateCookieValue(provider, returnedState);
  const a = Buffer.from(cookieVal, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function attachOAuthStateCookie(
  response: NextResponse,
  provider: OAuthProvider,
  state: string,
  baseUrl: string
): void {
  response.cookies.set(
    OAUTH_STATE_COOKIE,
    buildOAuthStateCookieValue(provider, state),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: baseUrl.startsWith("https://"),
      path: "/",
      maxAge: OAUTH_STATE_TTL_SECONDS,
    }
  );
}

export function clearOAuthStateCookie(response: NextResponse): void {
  response.cookies.set(OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export function redirectWithSsoError(
  baseUrl: string,
  message: string
): NextResponse {
  const target = new URL("/meadmin", baseUrl);
  target.searchParams.set("sso_error", message);
  const res = NextResponse.redirect(target);
  clearOAuthStateCookie(res);
  return res;
}

/**
 * Mencari AdminUser aktif yang menautkan & mengaktifkan SSO untuk provider + identitas tertentu.
 */
export async function findActiveAdminBySso(params: {
  provider: OAuthProvider;
  identifier: string;
}): Promise<{
  id: string;
  name: string;
  username: string;
  email: string;
} | null> {
  const normalized = params.identifier.trim().toLowerCase();
  if (!normalized) return null;

  const db = getDb();
  const prefRows = await db.systemSetting.findMany({
    where: { key: { startsWith: "admin_security:" } },
  });

  const matchedUserIds: string[] = [];
  for (const row of prefRows) {
    try {
      const parsed = JSON.parse(row.value) as Partial<AdminSecurityPrefs>;
      const userId = row.key.replace(/^admin_security:/, "");
      if (
        params.provider === "google" &&
        parsed.ssoGoogleEnabled === true &&
        typeof parsed.ssoGoogleEmail === "string" &&
        parsed.ssoGoogleEmail.trim().toLowerCase() === normalized
      ) {
        matchedUserIds.push(userId);
      } else if (
        params.provider === "github" &&
        parsed.ssoGithubEnabled === true &&
        typeof parsed.ssoGithubUsername === "string" &&
        parsed.ssoGithubUsername.trim().replace(/^@/, "").toLowerCase() ===
          normalized
      ) {
        matchedUserIds.push(userId);
      }
    } catch {
      // Abaikan JSON rusak
    }
  }

  if (matchedUserIds.length === 0) return null;

  const user = await db.adminUser.findFirst({
    where: {
      id: { in: matchedUserIds },
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
    },
  });

  return user;
}

/**
 * Menyelesaikan login OAuth: membuat sesi admin, update lastLoginAt, mencatat Audit Log lengkap.
 */
export async function completeOAuthLogin(params: {
  request: Request;
  baseUrl: string;
  provider: OAuthProvider;
  externalIdentity: string;
  startedAtMs: number;
}): Promise<NextResponse> {
  const { request, baseUrl, provider, externalIdentity, startedAtMs } = params;
  const { ipAddress, userAgent } = await getRequestMeta();
  const db = getDb();

  // Cek Fraud Defense IP Blacklist sebelum memproses login SSO
  const fraud = await getResolvedFraudDefense();
  if (fraud.enabled && isIpBlocked(ipAddress, fraud.blockedIps)) {
    const meta = buildLoginSecurityMeta({
      headers: request.headers,
      ipAddress,
      userAgent,
      identifierAttempted: `${provider}:${externalIdentity}`,
      captchaMode: "manual",
      captchaPassed: false,
      failureReason: "rate_limited",
      recentFailedAttempts15m: 0,
      isNewIpForUser: null,
      isNewDeviceForUser: null,
      startedAtMs,
    });
    await logAuditEvent({
      category: "auth",
      level: "security",
      module: "auth",
      action: "login_fraud_blocked",
      details: `Fraud Defense memblokir login SSO ${provider.toUpperCase()} dari IP blacklisted (${ipAddress}).`,
      ipAddress,
      userAgent,
      meta: meta as unknown as Record<string, unknown>,
    });
    return redirectWithSsoError(
      baseUrl,
      "Akses login dari alamat IP ini diblokir oleh Fraud Defense."
    );
  }

  const matchedUser = await findActiveAdminBySso({
    provider,
    identifier: externalIdentity,
  });

  if (!matchedUser) {
    const meta = buildLoginSecurityMeta({
      headers: request.headers,
      ipAddress,
      userAgent,
      identifierAttempted: `${provider}:${externalIdentity}`,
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
      details: `Login SSO ${provider.toUpperCase()} ditolak untuk ${externalIdentity} (belum ditautkan di Profil Admin atau akun nonaktif).`,
      ipAddress,
      userAgent,
      meta: meta as unknown as Record<string, unknown>,
    });

    return redirectWithSsoError(
      baseUrl,
      `Akun ${provider === "google" ? "Google" : "GitHub"} (${externalIdentity}) belum ditautkan/diaktifkan pada Profil Admin atau akun sedang nonaktif.`
    );
  }

  await db.adminUser.update({
    where: { id: matchedUser.id },
    data: { lastLoginAt: new Date() },
  });

  await createAdminSession(matchedUser.id);

  const meta = buildLoginSecurityMeta({
    headers: request.headers,
    ipAddress,
    userAgent,
    identifierAttempted: `${provider}:${externalIdentity}`,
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
    details: `Login SSO ${provider.toUpperCase()} berhasil oleh @${matchedUser.username} (${externalIdentity}) [${meta.client.browser}/${meta.client.os}]`,
    actorId: matchedUser.id,
    ipAddress,
    userAgent,
    meta: meta as unknown as Record<string, unknown>,
  });

  const res = NextResponse.redirect(new URL("/admin", baseUrl));
  clearOAuthStateCookie(res);
  return res;
}
