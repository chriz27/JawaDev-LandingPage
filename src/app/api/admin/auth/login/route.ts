import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";
import { loginSchema } from "@/lib/auth/validation";
import {
  verifyGoogleRecaptcha,
  verifyManualCaptcha,
  verifyRecaptchaEnterprise,
} from "@/lib/auth/captcha";
import {
  buildLoginSecurityMeta,
  parseUserAgentSummary,
} from "@/lib/auth/login-meta";
import {
  getResolvedFraudDefense,
  isIpBlocked,
} from "@/lib/cms/fraud-defense";
import {
  decryptSecret,
  getAdminSecurityPrefs,
  hashBackupCode,
  saveAdminSecurityPrefs,
  verifyTotpCode,
} from "@/lib/auth/security-prefs";
import { verifyPassword } from "@/lib/auth/password";
import {
  checkLoginRateLimit,
  recordLoginAttempt,
} from "@/lib/auth/rate-limit";
import { createAdminSession, getRequestMeta } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";

export async function POST(request: Request) {
  const startedAtMs = Date.now();

  if (!appEnv.DATABASE_URL) {
    return NextResponse.json(
      {
        error:
          "Database belum dikonfigurasi. Isi DATABASE_URL di .env lalu jalankan migrasi & seed.",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Input login tidak valid.",
      },
      { status: 400 }
    );
  }

  const identifier = parsed.data.identifier.toLowerCase();
  try {
  const { ipAddress, userAgent } = await getRequestMeta();
  const fraud = await getResolvedFraudDefense();
  const captchaMode: "google" | "manual" =
    fraud.captchaMode === "manual" ? "manual" : "google";
  const db = getDb();

  // Hitung percobaan gagal dalam 15 menit terakhir untuk analisa & deteksi anomali
  const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
  const recentFailedAttempts15m = await db.loginAttempt.count({
    where: {
      succeeded: false,
      createdAt: { gte: fifteenMinsAgo },
      OR: [{ identifier }, { ipAddress }],
    },
  });

  // Fraud Defense Layer 1: IP Blacklist
  if (fraud.enabled && isIpBlocked(ipAddress, fraud.blockedIps)) {
    const meta = buildLoginSecurityMeta({
      headers: request.headers,
      ipAddress,
      userAgent,
      identifierAttempted: identifier,
      captchaMode,
      captchaPassed: false,
      failureReason: "rate_limited",
      recentFailedAttempts15m,
      isNewIpForUser: null,
      isNewDeviceForUser: null,
      startedAtMs,
    });
    await logAuditEvent({
      category: "auth",
      level: "security",
      module: "auth",
      action: "login_fraud_blocked",
      details: `Fraud Defense memblokir IP blacklisted (${ipAddress}) untuk identifier ${identifier}.`,
      ipAddress,
      userAgent,
      meta: meta as unknown as Record<string, unknown>,
    });
    return NextResponse.json(
      { error: "Akses login dari alamat IP ini diblokir oleh Fraud Defense." },
      { status: 403 }
    );
  }

  // Fraud Defense Layer 2: Blokir Bot / CLI Otomatis (opsional)
  if (
    fraud.enabled &&
    fraud.blockAutomatedClients &&
    parseUserAgentSummary(userAgent).deviceType === "bot"
  ) {
    const meta = buildLoginSecurityMeta({
      headers: request.headers,
      ipAddress,
      userAgent,
      identifierAttempted: identifier,
      captchaMode,
      captchaPassed: false,
      failureReason: "rate_limited",
      recentFailedAttempts15m,
      isNewIpForUser: null,
      isNewDeviceForUser: null,
      startedAtMs,
    });
    await logAuditEvent({
      category: "auth",
      level: "security",
      module: "auth",
      action: "login_fraud_blocked",
      details: `Fraud Defense memblokir klien otomatis/bot (${meta.client.browser}) untuk identifier ${identifier}.`,
      ipAddress,
      userAgent,
      meta: meta as unknown as Record<string, unknown>,
    });
    return NextResponse.json(
      {
        error:
          "Permintaan login dari klien otomatis/bot diblokir oleh Fraud Defense.",
      },
      { status: 403 }
    );
  }

  // Validasi Captcha / Google Cloud Fraud Defense (Enterprise / v2 Checkbox / Manual)
  let captchaPassed = false;
  let captchaErrorMessage = "Jawaban captcha manual salah atau kedaluwarsa.";

  if (fraud.captchaMode === "enterprise") {
    const entRes = await verifyRecaptchaEnterprise({
      projectId: fraud.enterpriseProjectId,
      apiKey: fraud.enterpriseApiKey,
      siteKey: fraud.enterpriseSiteKey,
      token: parsed.data.recaptchaToken ?? "",
      expectedAction: "LOGIN",
      minScore: fraud.enterpriseMinScore,
    });
    captchaPassed = entRes.ok;
    if (!entRes.ok) {
      captchaErrorMessage =
        entRes.error ??
        "Verifikasi Google Cloud Fraud Defense gagal. Silakan coba lagi.";
    }
  } else if (fraud.captchaMode === "v2_checkbox") {
    captchaPassed = await verifyGoogleRecaptcha(
      parsed.data.recaptchaToken ?? "",
      fraud.recaptchaSecretKey
    );
    if (!captchaPassed) {
      captchaErrorMessage = "Verifikasi Google reCAPTCHA gagal. Silakan ulangi.";
    }
  } else {
    captchaPassed = verifyManualCaptcha(
      parsed.data.captchaToken,
      parsed.data.captchaAnswer
    );
  }

  if (!captchaPassed) {
    const meta = buildLoginSecurityMeta({
      headers: request.headers,
      ipAddress,
      userAgent,
      identifierAttempted: identifier,
      captchaMode,
      captchaPassed: false,
      failureReason: "captcha_invalid",
      recentFailedAttempts15m,
      isNewIpForUser: null,
      isNewDeviceForUser: null,
      startedAtMs,
    });

    await logAuditEvent({
      category: "auth",
      level: meta.detection.riskLevel === "high" ? "security" : "warning",
      module: "auth",
      action: "login_captcha_failed",
      details: `Verifikasi ${fraud.captchaMode} gagal untuk identifier ${identifier} (${captchaErrorMessage}) [${meta.client.browser}/${meta.client.os}, risk:${meta.detection.riskLevel}(${meta.detection.riskScore})]`,
      ipAddress,
      userAgent,
      meta: meta as unknown as Record<string, unknown>,
    });

    return NextResponse.json(
      { error: captchaErrorMessage },
      { status: 400 }
    );
  }

  const rateLimit = fraud.enabled
    ? await checkLoginRateLimit(identifier, ipAddress, {
        maxAttempts: fraud.maxFailedAttempts,
        windowSeconds: fraud.windowSeconds,
      })
    : { allowed: true, remainingAttempts: 99, retryAfterSeconds: 0 };
  if (!rateLimit.allowed) {
    const meta = buildLoginSecurityMeta({
      headers: request.headers,
      ipAddress,
      userAgent,
      identifierAttempted: identifier,
      captchaMode,
      captchaPassed: true,
      failureReason: "rate_limited",
      recentFailedAttempts15m,
      isNewIpForUser: null,
      isNewDeviceForUser: null,
      startedAtMs,
    });

    await logAuditEvent({
      category: "auth",
      level: "security",
      module: "auth",
      action: "login_rate_limited",
      details: `Percobaan login dibatasi untuk identifier ${identifier} [${meta.client.browser}/${meta.client.os}, risk:${meta.detection.riskLevel}(${meta.detection.riskScore})]`,
      ipAddress,
      userAgent,
      meta: meta as unknown as Record<string, unknown>,
    });

    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${rateLimit.retryAfterSeconds} detik.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  const user = await db.adminUser.findFirst({
    where: {
      OR: [{ username: identifier }, { email: identifier }],
    },
    include: { role: true },
  });

  // Cek apakah IP & perangkat pernah berhasil login sebelumnya untuk akun ini
  let isNewIpForUser: boolean | null = null;
  let isNewDeviceForUser: boolean | null = null;
  if (user) {
    const [seenIp, seenDevice] = await Promise.all([
      db.auditLog.count({
        where: {
          actorId: user.id,
          action: "login_success",
          ipAddress,
        },
      }),
      db.auditLog.count({
        where: {
          actorId: user.id,
          action: "login_success",
          userAgent: userAgent.slice(0, 255),
        },
      }),
    ]);
    isNewIpForUser = seenIp === 0;
    isNewDeviceForUser = seenDevice === 0;
  }

  const passwordValid =
    user && user.isActive
      ? await verifyPassword(parsed.data.password, user.passwordHash)
      : false;

  if (!user || !user.isActive || !passwordValid) {
    const failureReason = !user
      ? "user_not_found"
      : !user.isActive
        ? "account_inactive"
        : "invalid_password";

    await recordLoginAttempt({
      identifier,
      ipAddress,
      succeeded: false,
    });

    const meta = buildLoginSecurityMeta({
      headers: request.headers,
      ipAddress,
      userAgent,
      identifierAttempted: identifier,
      captchaMode,
      captchaPassed: true,
      failureReason,
      recentFailedAttempts15m: recentFailedAttempts15m + 1,
      isNewIpForUser,
      isNewDeviceForUser,
      startedAtMs,
    });

    await logAuditEvent({
      category: "auth",
      level: meta.detection.riskLevel === "high" ? "security" : "warning",
      module: "auth",
      action: "login_failed",
      details: `Login gagal untuk identifier ${identifier} (${failureReason}) [${meta.client.browser}/${meta.client.os}, risk:${meta.detection.riskLevel}(${meta.detection.riskScore})]`,
      actorId: user?.id ?? null,
      ipAddress,
      userAgent,
      meta: meta as unknown as Record<string, unknown>,
    });

    return NextResponse.json(
      { error: "Username/email atau kata sandi tidak valid." },
      { status: 401 }
    );
  }

  // Cek 2FA TOTP (hanya 6 digit Authenticator) atau Pemulihan Backup Code via modal [lupa OTP?]
  const securityPrefs = await getAdminSecurityPrefs(user.id);
  if (securityPrefs.twoFactorEnabled && securityPrefs.twoFactorSecretEnc) {
    const rawTotp = parsed.data.totpCode?.trim() || "";
    const fileCandidates = (parsed.data.backupFileCodes ?? [])
      .map((c) => c.trim())
      .filter(Boolean);
    const encPayload = parsed.data.encryptedBackupPayload?.trim() || "";

    if (!rawTotp && fileCandidates.length === 0 && !encPayload) {
      return NextResponse.json({
        ok: false,
        requires2fa: true,
        message:
          "Akun ini mengaktifkan 2FA. Masukkan kode OTP 6 digit dari aplikasi Authenticator.",
      });
    }

    const secret = decryptSecret(securityPrefs.twoFactorSecretEnc);
    // Input utama totpCode HANYA menerima kode OTP 6 digit TOTP dari Authenticator (bukan kode backup)
    let passed2fa =
      rawTotp && /^\d{6}$/.test(rawTotp) && secret
        ? verifyTotpCode(secret, rawTotp)
        : false;
    let usedBackupIdx = -1;

    // Jalur pemulihan [lupa OTP?]: file .json terenkripsi AES-256-GCM atau paste kode backup
    const decryptedFileCodes: string[] = [];
    if (!passed2fa && encPayload) {
      const decryptedJson = decryptSecret(encPayload);
      if (decryptedJson) {
        try {
          const decoded = JSON.parse(decryptedJson) as {
            userId?: string;
            codes?: unknown;
          };
          if (decoded.userId === user.id && Array.isArray(decoded.codes)) {
            for (const c of decoded.codes) {
              if (typeof c === "string" && c.trim()) {
                decryptedFileCodes.push(c.trim());
              }
            }
          }
        } catch {
          // Payload rusak / tidak valid
        }
      }
    }

    if (!passed2fa && securityPrefs.twoFactorBackupHashes.length > 0) {
      const recoveryCandidates = [...decryptedFileCodes, ...fileCandidates];
      for (const candidate of recoveryCandidates) {
        const candidateHash = hashBackupCode(candidate);
        const idx = securityPrefs.twoFactorBackupHashes.indexOf(candidateHash);
        if (idx !== -1) {
          usedBackupIdx = idx;
          passed2fa = true;
          break;
        }
      }
    }

    if (!passed2fa) {
      await recordLoginAttempt({
        identifier,
        ipAddress,
        succeeded: false,
      });

      const meta2fa = buildLoginSecurityMeta({
        headers: request.headers,
        ipAddress,
        userAgent,
        identifierAttempted: identifier,
        captchaMode,
        captchaPassed: true,
        failureReason: "invalid_password",
        recentFailedAttempts15m: recentFailedAttempts15m + 1,
        isNewIpForUser,
        isNewDeviceForUser,
        startedAtMs,
      });

      await logAuditEvent({
        category: "auth",
        level: "security",
        module: "auth",
        action: "login_2fa_failed",
        details: `Verifikasi 2FA gagal untuk @${user.username} [${meta2fa.client.browser}/${meta2fa.client.os}, risk:${meta2fa.detection.riskLevel}(${meta2fa.detection.riskScore})]`,
        actorId: user.id,
        ipAddress,
        userAgent,
        meta: meta2fa as unknown as Record<string, unknown>,
      });

      return NextResponse.json(
        { error: "Kode 2FA atau backup code tidak valid." },
        { status: 401 }
      );
    }

    // Jika login memakai one-time backup code, hapus kode tersebut agar tidak bisa dipakai ulang
    if (usedBackupIdx !== -1) {
      const remaining = securityPrefs.twoFactorBackupHashes.filter(
        (_, i) => i !== usedBackupIdx
      );
      await saveAdminSecurityPrefs(user.id, {
        ...securityPrefs,
        twoFactorBackupHashes: remaining,
      });
    }
  }

  const meta = buildLoginSecurityMeta({
    headers: request.headers,
    ipAddress,
    userAgent,
    identifierAttempted: identifier,
    captchaMode,
    captchaPassed: true,
    failureReason: null,
    recentFailedAttempts15m,
    isNewIpForUser,
    isNewDeviceForUser,
    startedAtMs,
  });

  // Fraud Defense Layer 3: Blokir otomatis jika Risk Score melewati ambang batas
  if (
    fraud.enabled &&
    fraud.blockHighRiskThreshold > 0 &&
    meta.detection.riskScore >= fraud.blockHighRiskThreshold
  ) {
    await logAuditEvent({
      category: "auth",
      level: "security",
      module: "auth",
      action: "login_fraud_blocked",
      details: `Fraud Defense memblokir login berisiko tinggi untuk @${user.username} (riskScore ${meta.detection.riskScore} >= ${fraud.blockHighRiskThreshold}, flags: ${meta.detection.riskFlags.join(",") || "-"}).`,
      actorId: user.id,
      ipAddress,
      userAgent,
      meta: meta as unknown as Record<string, unknown>,
    });
    return NextResponse.json(
      {
        error: `Login ditahan oleh Fraud Defense karena skor risiko tinggi (${meta.detection.riskScore}/100).`,
      },
      { status: 403 }
    );
  }

  await recordLoginAttempt({
    identifier,
    ipAddress,
    succeeded: true,
  });

  await createAdminSession(user.id);

  await db.adminUser.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  await logAuditEvent({
    category: "auth",
    level: meta.detection.riskLevel === "high" ? "security" : "info",
    module: "auth",
    action: "login_success",
    details: `Login admin terverifikasi (@${user.username}) [${meta.client.browser}/${meta.client.os}${meta.network.country ? ` · ${meta.network.country}` : ""}, risk:${meta.detection.riskLevel}(${meta.detection.riskScore})]`,
    actorId: user.id,
    targetType: "AdminUser",
    targetId: user.id,
    ipAddress,
    userAgent,
    meta: meta as unknown as Record<string, unknown>,
  });

  return NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      role: user.role.slug,
    },
  });
  } catch (err) {
    console.error("[admin_login] unhandled error:", err);
    const rawMsg = err instanceof Error ? err.message : "";
    let clientMsg =
      "Terjadi gangguan internal pada server autentikasi. Periksa log Vercel dan konfigurasi environment.";
    if (rawMsg.includes("AUTH_SECRET")) {
      clientMsg =
        "Konfigurasi AUTH_SECRET di Environment Variables Vercel belum terisi.";
    } else if (
      /Can't reach database|P1001|P1002|connect ECONNREFUSED|timeout/i.test(
        rawMsg
      )
    ) {
      clientMsg =
        "Server tidak dapat terhubung ke database PostgreSQL. Periksa DATABASE_URL di Vercel.";
    }
    return NextResponse.json({ error: clientMsg }, { status: 500 });
  }
}
