import { describe, expect, it } from "vitest";
import {
  SITE_SETTING_GROUPS,
  siteSettingsSchema,
} from "@/lib/cms/settings";
import {
  createAdminUserSchema,
  evaluatePasswordStrength,
  validateAdminModification,
} from "@/lib/cms/admin-users";
import { escapeCsvCell, formatAuditLogsCsv } from "@/lib/cms/log-export";
import {
  computeBackupChecksum,
  FULL_BACKUP_SCHEMA_VERSION,
  fullBackupPayloadSchema,
  verifyBackupChecksum,
} from "@/lib/cms/backup";
import { isGeminiQuotaError } from "@/lib/cms/ai-quota";
import { parseGoogleOAuthCredentialsJson } from "@/lib/cms/google-oauth-json";
import {
  fraudDefenseUpdateSchema,
  isIpBlocked,
  normalizeIpList,
} from "@/lib/cms/fraud-defense";

describe("Fase 6 — Pengaturan Situs & Validasi Admin", () => {
  it("menerima pengaturan situs valid dan menolak URL berbahaya", () => {
    expect(
      siteSettingsSchema.safeParse({
        site_name: "JawaDev",
        site_url: "https://jawadev.vercel.app",
        contact_email: "halo@jawadev.id",
        social_github: "https://github.com/jawadev",
      }).success
    ).toBe(true);

    expect(
      siteSettingsSchema.safeParse({
        site_name: "JawaDev",
        social_github: "javascript:alert(1)",
      }).success
    ).toBe(false);

    expect(
      siteSettingsSchema.safeParse({
        site_name: "JawaDev",
        social_linkedin: "javascript:alert(1)",
      }).success
    ).toBe(false);
  });

  it("memvalidasi 12 kanal sosial + pengaturan SEO dan memastikan pemetaan grup lengkap", () => {
    const parsed = siteSettingsSchema.safeParse({
      site_name: "JawaDev",
      studio_name: "JawaDev Studio Indonesia",
      site_url: "https://jawadev.vercel.app",
      contact_email: "admin@jawadev.id",
      contact_whatsapp: "+62 812-3456-7890",
      tagline: "WebApp Open-Source Modern",
      social_linkedin: "https://linkedin.com/company/jawadev",
      seo_meta_title: "JawaDev — Portofolio WebApp",
      seo_meta_description: "Portofolio open-source JawaDev oleh Arya.",
      seo_keywords: "jawadev, nextjs, webapp",
      seo_google_verification: "google-site-verification=abc123",
      seo_allow_index: "true",
      seo_enable_og: "true",
      seo_enable_sitemap: "true",
      seo_enable_jsonld: "true",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      const schemaKeys = Object.keys(parsed.data).sort();
      const groupKeys = Object.keys(SITE_SETTING_GROUPS).sort();
      expect(schemaKeys).toEqual(groupKeys);
      expect(SITE_SETTING_GROUPS.social_linkedin).toBe("social");
      expect(SITE_SETTING_GROUPS.seo_meta_title).toBe("seo");
      expect(SITE_SETTING_GROUPS.seo_allow_index).toBe("seo");
    }

    expect(
      siteSettingsSchema.safeParse({
        site_name: "JawaDev",
        seo_allow_index: "invalid_bool",
      }).success
    ).toBe(false);
  });

  it("mencegah admin menonaktifkan diri sendiri atau Superadmin aktif terakhir", () => {
    const selfBlock = validateAdminModification({
      actorId: "u1",
      targetId: "u1",
      targetCurrentRoleSlug: "superadmin",
      targetCurrentActive: true,
      nextActive: false,
      activeSuperadminCount: 2,
    });
    expect(selfBlock.allowed).toBe(false);

    const lastSuperadminBlock = validateAdminModification({
      actorId: "u2",
      targetId: "u1",
      targetCurrentRoleSlug: "superadmin",
      targetCurrentActive: true,
      nextRoleSlug: "moderator",
      activeSuperadminCount: 1,
    });
    expect(lastSuperadminBlock.allowed).toBe(false);

    const okUpdate = validateAdminModification({
      actorId: "u1",
      targetId: "u2",
      targetCurrentRoleSlug: "editor",
      targetCurrentActive: true,
      nextRoleSlug: "moderator",
      activeSuperadminCount: 1,
    });
    expect(okUpdate.allowed).toBe(true);
  });

  it("memvalidasi pembuatan admin baru (min 6 karakter) dan indikator kekuatan kata sandi", () => {
    expect(
      createAdminUserSchema.safeParse({
        name: "Budi",
        username: "budi_mod",
        email: "budi@jawadev.id",
        password: "PasswordKuat2026!",
        roleSlug: "moderator",
      }).success
    ).toBe(true);

    expect(
      createAdminUserSchema.safeParse({
        name: "Budi",
        username: "budi_mod",
        email: "budi@jawadev.id",
        password: "abc123",
        roleSlug: "moderator",
      }).success
    ).toBe(true);

    expect(
      createAdminUserSchema.safeParse({
        name: "Budi",
        username: "budi_mod",
        email: "budi@jawadev.id",
        password: "12345",
        roleSlug: "moderator",
      }).success
    ).toBe(false);

    expect(evaluatePasswordStrength("12345").level).toBe("too_short");
    expect(evaluatePasswordStrength("abcdef").level).toBe("weak");
    expect(evaluatePasswordStrength("abc123").level).toBe("medium");
    expect(evaluatePasswordStrength("Abc123").level).toBe("strong");
    expect(evaluatePasswordStrength("Abc123!@#").level).toBe("very_strong");
  });
});

describe("Fase 6 — Ekspor CSV Audit Log (Anti Formula Injection)", () => {
  it("menetralkan cell berbahaya yang diawali =, +, -, atau @", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe(`"'=CMD|' /C calc'!A0"`);
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe(`"'+SUM(A1:A2)"`);
    expect(escapeCsvCell('Teks "normal"')).toBe(`"Teks ""normal"""`);
  });

  it("menghasilkan CSV valid lengkap dengan header", () => {
    const csv = formatAuditLogsCsv([
      {
        id: "log1",
        category: "auth",
        level: "info",
        module: "auth",
        action: "login_success",
        details: "Login berhasil",
        actorUsername: "arya",
        ipAddress: "127.0.0.1",
        createdAt: "2026-12-26T10:00:00.000Z",
      },
    ]);
    expect(csv.split("\n")).toHaveLength(2);
    expect(csv).toContain("id,created_at,category");
    expect(csv).toContain('"login_success"');
  });

  it("memverifikasi checksum SHA-256 Full Backup dan mendeteksi manipulasi berkas", () => {
    const sampleData = {
      permissions: [],
      roles: [],
      rolePermissions: [],
      adminUsers: [],
      siteSettings: [{ key: "site_name", value: "JawaDev", group: "identity" }],
      systemSettings: [],
      pages: [],
      pageSections: [],
      articleCategories: [],
      projects: [],
      projectChangelogs: [],
      articles: [],
      contentMedia: [],
      analyticsEvents: [],
      auditLogs: [],
    };
    const checksum = computeBackupChecksum(sampleData);
    const payload = {
      schemaVersion: FULL_BACKUP_SCHEMA_VERSION,
      backupType: "full" as const,
      exportedAt: new Date().toISOString(),
      exportedBy: "arya",
      appVersion: "1.0.0",
      integrity: { algorithm: "sha256" as const, checksum },
      counts: { siteSettings: 1 },
      data: sampleData,
    };

    const parsed = fullBackupPayloadSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(verifyBackupChecksum(parsed.data)).toBe(true);

      // Simulasi berkas backup dimodifikasi / korup
      const tampered = {
        ...parsed.data,
        data: {
          ...parsed.data.data,
          siteSettings: [{ key: "site_name", value: "Hacked", group: "identity" }],
        },
      };
      expect(verifyBackupChecksum(tampered)).toBe(false);
    }
  });

  it("mem-parse berkas JSON kredensial Google OAuth (web & installed) dan menolak JSON tidak valid", () => {
    const validWeb = parseGoogleOAuthCredentialsJson(
      JSON.stringify({
        web: {
          client_id: "123456.apps.googleusercontent.com",
          project_id: "jawadev-prod",
          client_secret: "GOCSPX-secret123",
          redirect_uris: ["https://jawadev.vercel.app/api/admin/auth/oauth/google/callback"],
        },
      })
    );
    expect(validWeb.ok).toBe(true);
    if (validWeb.ok) {
      expect(validWeb.clientId).toBe("123456.apps.googleusercontent.com");
      expect(validWeb.clientSecret).toBe("GOCSPX-secret123");
      expect(validWeb.projectId).toBe("jawadev-prod");
      expect(validWeb.warning).toBeUndefined();
    }

    const desktopJson = parseGoogleOAuthCredentialsJson(
      JSON.stringify({
        installed: {
          client_id: "999.apps.googleusercontent.com",
          client_secret: "GOCSPX-desktop",
        },
      })
    );
    expect(desktopJson.ok).toBe(true);
    if (desktopJson.ok) {
      expect(desktopJson.warning).toBeTruthy();
    }

    expect(parseGoogleOAuthCredentialsJson("{invalid json").ok).toBe(false);
    expect(parseGoogleOAuthCredentialsJson(JSON.stringify({ web: {} })).ok).toBe(
      false
    );
  });

  it("memvalidasi konfigurasi Fraud Defense, normalisasi IP blacklist, dan pencocokan IP diblokir", () => {
    expect(
      fraudDefenseUpdateSchema.safeParse({
        enabled: true,
        maxFailedAttempts: 5,
        windowSeconds: 120,
        blockAutomatedClients: true,
        blockHighRiskThreshold: 70,
        blockedIps: ["203.0.113.10", "198.51.100.5"],
        captchaProvider: "enterprise",
        enterpriseProjectId: "gen-lang-client-0662903085",
        enterpriseSiteKey: "6LfyVIuAAAAAANULv8sBfuDeFOEn_SMYb0zgHt_T",
        enterpriseMinScore: 0.5,
      }).success
    ).toBe(true);

    expect(
      fraudDefenseUpdateSchema.safeParse({
        enabled: true,
        maxFailedAttempts: 5,
        windowSeconds: 60,
        blockAutomatedClients: false,
        blockHighRiskThreshold: 25, // tidak valid (harus 0 atau 40..100)
        blockedIps: [],
        recaptchaEnabled: false,
      }).success
    ).toBe(false);

    const ips = normalizeIpList([" 203.0.113.10 ", "198.51.100.5,203.0.113.10"]);
    expect(ips).toEqual(["203.0.113.10", "198.51.100.5"]);
    expect(isIpBlocked("203.0.113.10", ips)).toBe(true);
    expect(isIpBlocked("127.0.0.1", ips)).toBe(false);

    expect(
      isGeminiQuotaError(new Error("429 RESOURCE_EXHAUSTED: Quota exceeded"))
    ).toBe(true);
    expect(isGeminiQuotaError(new Error("Network connection reset"))).toBe(
      false
    );
  });
});
