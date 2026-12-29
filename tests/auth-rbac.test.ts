import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  PERMISSIONS,
  ROLE_DEFAULT_PERMISSIONS,
  canHardDeleteContent,
  canTransitionContentStatus,
  hasPermission,
} from "@/lib/auth/permissions";
import { evaluateRateLimit } from "@/lib/auth/rate-limit";
import {
  changePasswordSchema,
  loginSchema,
  updateProfileSchema,
} from "@/lib/auth/validation";
import { sanitizeAuditDetails, sanitizeAuditMeta } from "@/lib/audit";
import {
  buildLoginSecurityMeta,
  parseUserAgentSummary,
} from "@/lib/auth/login-meta";
import {
  decryptSecret,
  encryptSecret,
  generateBackupCodes,
  generateBase32Secret,
  generateTotpCode,
  hashBackupCode,
  verifyTotpCode,
} from "@/lib/auth/security-prefs";
import { generateSessionToken, hashSessionToken } from "@/lib/auth/session";
import {
  buildBackupCodesFileContent,
  buildBackupFileName,
  ENCRYPTED_BACKUP_SCHEMA,
  extractBackupCodesFromText,
  parseUploadedBackupFile,
} from "@/lib/auth/backup-codes-file";
import {
  buildOAuthStateCookieValue,
  createOAuthStateToken,
  resolveOAuthBaseUrl,
  verifyOAuthStateCookie,
} from "@/lib/auth/oauth";
import {
  generateManualCaptcha,
  verifyManualCaptcha,
} from "@/lib/auth/captcha";

describe("Fase 2 — Password Hashing & Session Security", () => {
  it("melakukan hash password dengan bcryptjs dan memverifikasi dengan benar", async () => {
    const plain = "JawaDevAman2026!";
    const hash = await hashPassword(plain);

    expect(hash).not.toBe(plain);
    expect(hash.startsWith("$2")).toBe(true);
    expect(await verifyPassword(plain, hash)).toBe(true);
    expect(await verifyPassword("PasswordSalah123", hash)).toBe(false);
  });

  it("menghasilkan token sesi acak dan menyimpannya sebagai hash SHA-256", () => {
    const tokenA = generateSessionToken();
    const tokenB = generateSessionToken();
    const hashA = hashSessionToken(tokenA);

    expect(tokenA).not.toBe(tokenB);
    expect(tokenA.length).toBe(64);
    expect(hashA).not.toBe(tokenA);
    expect(hashA.length).toBe(64);
    expect(hashSessionToken(tokenA)).toBe(hashA);
  });
});

describe("Fase 2 — RBAC & Workflow Status Konten (ADR-005)", () => {
  it("memberikan seluruh izin kepada Superadmin", () => {
    const perms = ROLE_DEFAULT_PERMISSIONS.superadmin;
    expect(hasPermission(perms, PERMISSIONS.ADMINS_MANAGE)).toBe(true);
    expect(hasPermission(perms, PERMISSIONS.MAINTENANCE_MANAGE)).toBe(true);
    expect(hasPermission(perms, PERMISSIONS.PAGES_CUSTOM_HTML)).toBe(true);
    expect(hasPermission(perms, PERMISSIONS.LOGS_EXPORT)).toBe(true);
    expect(canHardDeleteContent("superadmin")).toBe(true);
  });

  it("membatasi Moderator agar tidak bisa kelola admin, HTML kustom, ekspor log, atau hard delete", () => {
    const perms = ROLE_DEFAULT_PERMISSIONS.moderator;
    expect(hasPermission(perms, PERMISSIONS.PROJECTS_PUBLISH)).toBe(true);
    expect(hasPermission(perms, PERMISSIONS.ARTICLES_PUBLISH)).toBe(true);
    expect(hasPermission(perms, PERMISSIONS.ADMINS_MANAGE)).toBe(false);
    expect(hasPermission(perms, PERMISSIONS.PAGES_CUSTOM_HTML)).toBe(false);
    expect(hasPermission(perms, PERMISSIONS.LOGS_EXPORT)).toBe(false);
    expect(canHardDeleteContent("moderator")).toBe(false);
  });

  it("membatasi Editor Konten hanya pada transisi draft <-> pending", () => {
    const perms = ROLE_DEFAULT_PERMISSIONS.editor;
    expect(hasPermission(perms, PERMISSIONS.PROJECTS_WRITE)).toBe(true);
    expect(hasPermission(perms, PERMISSIONS.PROJECTS_PUBLISH)).toBe(false);
    expect(canTransitionContentStatus("editor", "draft", "pending")).toBe(true);
    expect(canTransitionContentStatus("editor", "pending", "draft")).toBe(true);
    expect(canTransitionContentStatus("editor", "draft", "publish")).toBe(false);
    expect(canTransitionContentStatus("editor", "draft", "schedule")).toBe(false);
    expect(canTransitionContentStatus("editor", "trash", "draft")).toBe(false);
    expect(canHardDeleteContent("editor")).toBe(false);
  });
});

describe("Fase 2 — Rate Limiting, Sanitasi Audit Log & Validasi Input", () => {
  it("memblokir login saat percobaan gagal mencapai batas maksimal", () => {
    const ok = evaluateRateLimit(2, 5, 60);
    expect(ok.allowed).toBe(true);
    expect(ok.remainingAttempts).toBe(3);

    const blocked = evaluateRateLimit(5, 5, 60);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remainingAttempts).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(60);
  });

  it("menyensor password, token, dan secret dari rincian audit log", () => {
    const raw =
      "Login gagal untuk arya password=Rahasia123 token:abc999 secret=xyz";
    const cleaned = sanitizeAuditDetails(raw);
    expect(cleaned).not.toContain("Rahasia123");
    expect(cleaned).not.toContain("abc999");
    expect(cleaned).not.toContain("xyz");
    expect(cleaned).toContain("[REDACTED]");
  });

  it("memvalidasi input login, profil, dan aturan kata sandi baru minimal 6 karakter", () => {
    expect(loginSchema.safeParse({ identifier: "arya", password: "abc" }).success).toBe(true);
    expect(loginSchema.safeParse({ identifier: "a", password: "" }).success).toBe(false);

    expect(
      updateProfileSchema.safeParse({
        name: "Arya",
        username: "arya_dev",
        email: "arya@jawadev.id",
        bio: "Developer",
      }).success
    ).toBe(true);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPassword123!",
        newPassword: "short",
        confirmPassword: "short",
      }).success
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPassword123!",
        newPassword: "abc123",
        confirmPassword: "abc123",
      }).success
    ).toBe(true);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPassword123!",
        newPassword: "NewStrongPass2026!",
        confirmPassword: "NewStrongPass2026!",
      }).success
    ).toBe(true);
  });

  it("memverifikasi manual captcha bertanda tangan HMAC dan menolak jawaban salah/kedaluwarsa", () => {
    const now = Date.now();
    const challenge = generateManualCaptcha(now);
    const match = challenge.question.match(/^(\d+)\s*([+-])\s*(\d+)/);
    expect(match).not.toBeNull();
    const expected =
      match![2] === "+"
        ? Number(match![1]) + Number(match![3])
        : Number(match![1]) - Number(match![3]);

    expect(verifyManualCaptcha(challenge.challengeToken, String(expected), now + 1000)).toBe(true);
    expect(verifyManualCaptcha(challenge.challengeToken, String(expected + 1), now + 1000)).toBe(false);
    expect(verifyManualCaptcha(challenge.challengeToken, String(expected), now + 10 * 60 * 1000)).toBe(false);
  });

  it("mengekstrak meta login lengkap dan menghitung skor risiko untuk deteksi anomali", () => {
    const mobileUa =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
    expect(parseUserAgentSummary(mobileUa)).toEqual({
      deviceType: "mobile",
      os: "Android",
      browser: "Chrome",
    });

    const botUa = "curl/8.5.0";
    const headers = new Headers({
      "x-vercel-ip-country": "ID",
      "x-vercel-ip-city": "Jakarta",
      "x-forwarded-for": "203.0.113.10, 10.0.0.1",
      "accept-language": "id-ID,id;q=0.9",
      "sec-fetch-site": "cross-site",
    });

    const meta = buildLoginSecurityMeta({
      headers,
      ipAddress: "203.0.113.10",
      userAgent: botUa,
      identifierAttempted: "arya",
      captchaMode: "manual",
      captchaPassed: false,
      failureReason: "captcha_invalid",
      recentFailedAttempts15m: 5,
      isNewIpForUser: true,
      isNewDeviceForUser: true,
      startedAtMs: Date.now() - 25,
    });

    expect(meta.network.country).toBe("ID");
    expect(meta.network.city).toBe("Jakarta");
    expect(meta.client.deviceType).toBe("bot");
    expect(meta.detection.riskLevel).toBe("high");
    expect(meta.detection.riskScore).toBeGreaterThanOrEqual(50);
    expect(meta.detection.riskFlags).toContain("automated_client");
    expect(meta.detection.riskFlags).toContain("brute_force_burst");
    expect(meta.detection.riskFlags).toContain("captcha_mismatch");

    const sanitized = sanitizeAuditMeta({
      nested: { password: "secret", ok: true },
      token: "abc",
    }) as Record<string, unknown>;
    expect(sanitized.token).toBe("[REDACTED]");
    expect((sanitized.nested as Record<string, unknown>).password).toBe("[REDACTED]");
  });

  it("menghasilkan & memverifikasi TOTP 2FA RFC 6238, enkripsi AES-256-GCM, serta backup codes", () => {
    const secret = generateBase32Secret(20);
    expect(secret.length).toBeGreaterThanOrEqual(24);

    const now = Date.now();
    const code = generateTotpCode(secret, now);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code, now)).toBe(true);
    expect(verifyTotpCode(secret, "000000", now)).toBe(code === "000000");

    const enc = encryptSecret(secret);
    expect(enc).not.toContain(secret);
    expect(decryptSecret(enc)).toBe(secret);

    const { plainCodes, hashes } = generateBackupCodes(6);
    expect(plainCodes).toHaveLength(6);
    expect(hashes).toHaveLength(6);
    expect(hashBackupCode(plainCodes[0])).toBe(hashes[0]);

    const fileTxt = buildBackupCodesFileContent({
      username: "arya",
      email: "admin@jawadev.local",
      codes: plainCodes,
    });
    expect(extractBackupCodesFromText(fileTxt)).toEqual(plainCodes);
    expect(buildBackupFileName("arya", "JawaDev Lab")).toBe(
      "arya-backup-code-jawadev-lab.json"
    );

    const encFileJson = JSON.stringify({
      schema: ENCRYPTED_BACKUP_SCHEMA,
      algorithm: "aes-256-gcm",
      account: "arya",
      issuer: "JawaDev",
      createdAt: new Date().toISOString(),
      encryptedPayload: encryptSecret(
        JSON.stringify({ userId: "u1", codes: plainCodes })
      ),
    });
    const parsedUpload = parseUploadedBackupFile(encFileJson);
    expect(parsedUpload.kind).toBe("encrypted");
    if (parsedUpload.kind === "encrypted") {
      const dec = decryptSecret(parsedUpload.encryptedPayload);
      expect(dec).toBeTruthy();
      expect(JSON.parse(dec!).codes).toEqual(plainCodes);
    }
  });

  it("memverifikasi CSRF state cookie OAuth dan mendeteksi origin HTTPS dari proxy header (ngrok/Vercel)", () => {
    const state = createOAuthStateToken();
    expect(state.length).toBe(48);

    const cookieVal = buildOAuthStateCookieValue("google", state);
    expect(verifyOAuthStateCookie(cookieVal, "google", state)).toBe(true);
    expect(verifyOAuthStateCookie(cookieVal, "github", state)).toBe(false);
    expect(verifyOAuthStateCookie(cookieVal, "google", "wrong-state")).toBe(
      false
    );

    const proxiedReq = new Request(
      "http://localhost:3000/api/admin/auth/oauth/google",
      {
        headers: {
          "x-forwarded-proto": "https",
          "x-forwarded-host": "jawadev-dev.ngrok-free.app",
        },
      }
    );
    expect(resolveOAuthBaseUrl(proxiedReq)).toBe(
      "https://jawadev-dev.ngrok-free.app"
    );

    const localReq = new Request(
      "http://localhost:3000/api/admin/auth/oauth/google"
    );
    expect(resolveOAuthBaseUrl(localReq)).toBe("http://localhost:3000");
  });
});
