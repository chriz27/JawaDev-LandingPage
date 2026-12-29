import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import {
  buildBackupFileName,
  ENCRYPTED_BACKUP_SCHEMA,
  type EncryptedBackupFileEnvelope,
} from "@/lib/auth/backup-codes-file";
import { verifyPassword } from "@/lib/auth/password";
import {
  buildOtpAuthUri,
  encryptSecret,
  generateBackupCodes,
  generateBase32Secret,
  getAdminSecurityPrefs,
  saveAdminSecurityPrefs,
  verifyTotpCode,
} from "@/lib/auth/security-prefs";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

const securityActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_session_policy"),
    singleSessionOnly: z.boolean(),
  }),
  z.object({
    action: z.literal("setup_2fa"),
  }),
  z.object({
    action: z.literal("verify_enable_2fa"),
    secret: z.string().trim().min(16).max(64),
    code: z.string().trim().min(6).max(10),
  }),
  z.object({
    action: z.literal("reset_2fa"),
    currentPassword: z.string().min(1, "Kata sandi saat ini wajib diisi."),
  }),
  z.object({
    action: z.literal("update_sso"),
    ssoGoogleEnabled: z.boolean(),
    ssoGoogleEmail: z
      .string()
      .trim()
      .toLowerCase()
      .email("Format email Google tidak valid."),
  }),
  z.object({
    action: z.literal("reset_sso"),
  }),
  z.object({
    action: z.literal("update_github_sso"),
    ssoGithubEnabled: z.boolean(),
    ssoGithubUsername: z
      .string()
      .trim()
      .transform((val) => val.replace(/^@/, ""))
      .pipe(
        z
          .string()
          .regex(
            /^[a-zA-Z0-9-]{1,39}$/,
            "Username GitHub hanya boleh huruf, angka, dan tanda hubung (1-39 karakter)."
          )
      ),
  }),
  z.object({
    action: z.literal("reset_github_sso"),
  }),
]);

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = securityActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Permintaan tidak valid." },
      { status: 400 }
    );
  }

  const db = getDb();
  const prefs = await getAdminSecurityPrefs(admin.id);
  const { ipAddress, userAgent } = await getRequestMeta();
  const payload = parsed.data;

  // 1. Kebijakan Single Session vs Multi Session
  if (payload.action === "update_session_policy") {
    const nextPrefs = {
      ...prefs,
      singleSessionOnly: payload.singleSessionOnly,
    };
    await saveAdminSecurityPrefs(admin.id, nextPrefs);

    let revokedOthers = 0;
    if (payload.singleSessionOnly) {
      const del = await db.adminSession.deleteMany({
        where: {
          userId: admin.id,
          id: { not: admin.sessionId },
        },
      });
      revokedOthers = del.count;
    }

    await logAuditEvent({
      category: "auth",
      level: "security",
      module: "profile",
      action: "session_policy_updated",
      details: `Kebijakan sesi @${admin.username} diubah ke ${
        payload.singleSessionOnly
          ? `Hanya 1 Sesi Aktif (${revokedOthers} sesi lain diputus)`
          : "Multi-Perangkat (boleh lebih dari 1 sesi)"
      }.`,
      actorId: admin.id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      singleSessionOnly: payload.singleSessionOnly,
      revokedOthers,
    });
  }

  // 2. Generate secret 2FA TOTP baru (belum aktif sebelum diverifikasi)
  if (payload.action === "setup_2fa") {
    const siteRow = await db.siteSetting.findUnique({
      where: { key: "site_name" },
    });
    const issuer = siteRow?.value?.trim() || "JawaDev CMS";
    const secret = generateBase32Secret(20);
    const otpauthUri = buildOtpAuthUri({
      issuer,
      accountName: admin.email || admin.username,
      secret,
    });
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0A1F44",
        light: "#FFFFFF",
      },
    });

    return NextResponse.json({
      ok: true,
      secret,
      issuer,
      otpauthUri,
      qrDataUrl,
    });
  }

  // 3. Verifikasi kode 6 digit pertama & aktifkan 2FA + buat 6 backup codes
  if (payload.action === "verify_enable_2fa") {
    const valid = verifyTotpCode(payload.secret, payload.code);
    if (!valid) {
      return NextResponse.json(
        {
          error:
            "Kode 6 digit TOTP tidak cocok. Pastikan jam perangkat sinkron lalu coba lagi.",
        },
        { status: 400 }
      );
    }

    const { plainCodes, hashes } = generateBackupCodes(6);
    await saveAdminSecurityPrefs(admin.id, {
      ...prefs,
      twoFactorEnabled: true,
      twoFactorSecretEnc: encryptSecret(payload.secret),
      twoFactorBackupHashes: hashes,
    });

    const siteRow = await db.siteSetting.findUnique({
      where: { key: "site_name" },
    });
    const institutionName = siteRow?.value?.trim() || "JawaDev";
    const createdAt = new Date().toISOString();
    const encryptedPayload = encryptSecret(
      JSON.stringify({
        userId: admin.id,
        username: admin.username,
        codes: plainCodes,
        createdAt,
      })
    );
    const envelope: EncryptedBackupFileEnvelope = {
      schema: ENCRYPTED_BACKUP_SCHEMA,
      algorithm: "aes-256-gcm",
      account: admin.username,
      issuer: institutionName,
      createdAt,
      encryptedPayload,
    };

    await logAuditEvent({
      category: "auth",
      level: "security",
      module: "profile",
      action: "two_factor_enabled",
      details: `Autentikasi 2FA (TOTP) diaktifkan untuk akun @${admin.username}.`,
      actorId: admin.id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      twoFactorEnabled: true,
      backupCodes: plainCodes,
      encryptedBackupFile: {
        filename: buildBackupFileName(admin.username, institutionName),
        jsonContent: JSON.stringify(envelope, null, 2),
      },
    });
  }

  // 4. Reset / Nonaktifkan 2FA (butuh konfirmasi kata sandi saat ini)
  if (payload.action === "reset_2fa") {
    const user = await db.adminUser.findUnique({
      where: { id: admin.id },
      select: { passwordHash: true },
    });
    if (
      !user ||
      !(await verifyPassword(payload.currentPassword, user.passwordHash))
    ) {
      return NextResponse.json(
        { error: "Kata sandi saat ini salah. Reset 2FA dibatalkan." },
        { status: 400 }
      );
    }

    await saveAdminSecurityPrefs(admin.id, {
      ...prefs,
      twoFactorEnabled: false,
      twoFactorSecretEnc: null,
      twoFactorBackupHashes: [],
    });

    await logAuditEvent({
      category: "auth",
      level: "security",
      module: "profile",
      action: "two_factor_reset",
      details: `Pengaturan 2FA (TOTP) direset & dinonaktifkan oleh @${admin.username}.`,
      actorId: admin.id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      twoFactorEnabled: false,
    });
  }

  // 5. Simpan / perbarui penautan Google SSO
  if (payload.action === "update_sso") {
    await saveAdminSecurityPrefs(admin.id, {
      ...prefs,
      ssoGoogleEnabled: payload.ssoGoogleEnabled,
      ssoGoogleEmail: payload.ssoGoogleEmail,
    });

    await logAuditEvent({
      category: "auth",
      level: "security",
      module: "profile",
      action: "sso_updated",
      details: `Pengaturan Google SSO diperbarui oleh @${admin.username} (${payload.ssoGoogleEmail}, aktif=${payload.ssoGoogleEnabled}).`,
      actorId: admin.id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      ssoGoogleEnabled: payload.ssoGoogleEnabled,
      ssoGoogleEmail: payload.ssoGoogleEmail,
    });
  }

  // 6. Reset penautan Google SSO
  if (payload.action === "reset_sso") {
    await saveAdminSecurityPrefs(admin.id, {
      ...prefs,
      ssoGoogleEnabled: false,
      ssoGoogleEmail: null,
    });

    await logAuditEvent({
      category: "auth",
      level: "security",
      module: "profile",
      action: "sso_reset",
      details: `Tautan Google SSO direset oleh @${admin.username}.`,
      actorId: admin.id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      ssoGoogleEnabled: false,
      ssoGoogleEmail: null,
    });
  }

  // 7. Simpan / perbarui penautan GitHub OAuth SSO
  if (payload.action === "update_github_sso") {
    await saveAdminSecurityPrefs(admin.id, {
      ...prefs,
      ssoGithubEnabled: payload.ssoGithubEnabled,
      ssoGithubUsername: payload.ssoGithubUsername,
    });

    await logAuditEvent({
      category: "auth",
      level: "security",
      module: "profile",
      action: "github_sso_updated",
      details: `Pengaturan GitHub OAuth SSO diperbarui oleh @${admin.username} (@${payload.ssoGithubUsername}, aktif=${payload.ssoGithubEnabled}).`,
      actorId: admin.id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      ssoGithubEnabled: payload.ssoGithubEnabled,
      ssoGithubUsername: payload.ssoGithubUsername,
    });
  }

  // 8. Reset penautan GitHub OAuth SSO
  await saveAdminSecurityPrefs(admin.id, {
    ...prefs,
    ssoGithubEnabled: false,
    ssoGithubUsername: null,
  });

  await logAuditEvent({
    category: "auth",
    level: "security",
    module: "profile",
    action: "github_sso_reset",
    details: `Tautan GitHub OAuth SSO direset oleh @${admin.username}.`,
    actorId: admin.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({
    ok: true,
    ssoGithubEnabled: false,
    ssoGithubUsername: null,
  });
}
