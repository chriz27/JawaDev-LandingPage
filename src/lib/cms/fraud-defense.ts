import { z } from "zod";
import { decryptSecret, encryptSecret } from "@/lib/auth/security-prefs";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";

const FRAUD_DEFENSE_KEY = "cms_fraud_defense_v1";

export type CaptchaProviderMode = "manual" | "enterprise" | "v2_checkbox";

export interface StoredFraudDefense {
  enabled: boolean;
  maxFailedAttempts: number;
  windowSeconds: number;
  blockAutomatedClients: boolean;
  blockHighRiskThreshold: number; // 0 = hanya log (tidak blokir otomatis), 40..100 = blokir
  blockedIps: string[];
  captchaProvider: CaptchaProviderMode;
  // Google Cloud Fraud Defense (reCAPTCHA Enterprise)
  enterpriseProjectId: string;
  enterpriseSiteKey: string;
  enterpriseApiKeyEnc: string | null;
  enterpriseMinScore: number; // 0.1 .. 0.9 (default 0.5)
  // Google reCAPTCHA v2 Checkbox (klasik)
  recaptchaEnabled: boolean;
  recaptchaSiteKey: string;
  recaptchaSecretKeyEnc: string | null;
  updatedAt: string;
}

export interface ResolvedFraudDefense {
  enabled: boolean;
  maxFailedAttempts: number;
  windowSeconds: number;
  blockAutomatedClients: boolean;
  blockHighRiskThreshold: number;
  blockedIps: string[];
  captchaProvider: CaptchaProviderMode;
  captchaMode: CaptchaProviderMode;
  // Enterprise
  enterpriseProjectId: string;
  enterpriseSiteKey: string;
  enterpriseApiKey: string;
  enterpriseMinScore: number;
  enterpriseActive: boolean;
  enterpriseSource: "db" | "env" | "none";
  // v2 Checkbox
  recaptchaEnabled: boolean;
  recaptchaSiteKey: string;
  recaptchaSecretKey: string;
  recaptchaActive: boolean;
  recaptchaSource: "db" | "env" | "none";
}

export interface PublicFraudDefenseView {
  enabled: boolean;
  maxFailedAttempts: number;
  windowSeconds: number;
  blockAutomatedClients: boolean;
  blockHighRiskThreshold: number;
  blockedIps: string[];
  captchaProvider: CaptchaProviderMode;
  captchaMode: CaptchaProviderMode;
  enterpriseProjectId: string;
  enterpriseSiteKey: string;
  hasEnterpriseApiKey: boolean;
  enterpriseMinScore: number;
  enterpriseActive: boolean;
  enterpriseSource: "db" | "env" | "none";
  recaptchaEnabled: boolean;
  recaptchaSiteKey: string;
  hasRecaptchaSecret: boolean;
  recaptchaActive: boolean;
  recaptchaSource: "db" | "env" | "none";
  updatedAt: string;
}

export const fraudDefenseUpdateSchema = z.object({
  enabled: z.boolean(),
  maxFailedAttempts: z.coerce.number().int().min(1).max(20),
  windowSeconds: z.coerce.number().int().min(15).max(3600),
  blockAutomatedClients: z.boolean(),
  blockHighRiskThreshold: z.coerce
    .number()
    .int()
    .refine((v) => v === 0 || (v >= 40 && v <= 100), {
      message: "Ambang Risk Score harus 0 (hanya log) atau antara 40 hingga 100.",
    }),
  blockedIps: z.array(z.string().trim().max(64)).max(200),
  captchaProvider: z
    .enum(["manual", "enterprise", "v2_checkbox"])
    .optional()
    .default("manual"),
  enterpriseProjectId: z.string().trim().max(128).optional().default(""),
  enterpriseSiteKey: z.string().trim().max(255).optional().default(""),
  enterpriseApiKey: z.string().trim().max(255).optional(),
  enterpriseMinScore: z.coerce.number().min(0.1).max(0.95).optional().default(0.5),
  recaptchaEnabled: z.boolean().optional().default(false),
  recaptchaSiteKey: z.string().trim().max(255).optional().default(""),
  recaptchaSecretKey: z.string().trim().max(255).optional(),
});

function getDefaultStored(): StoredFraudDefense {
  const envMax = Number(process.env.LOGIN_RATE_LIMIT_MAX_ATTEMPTS ?? 5);
  const envWin = Number(process.env.LOGIN_RATE_LIMIT_WINDOW_SECONDS ?? 60);
  const hasEnvEnterprise = Boolean(
    process.env.RECAPTCHA_ENTERPRISE_PROJECT_ID?.trim() &&
      process.env.RECAPTCHA_ENTERPRISE_SITE_KEY?.trim() &&
      process.env.RECAPTCHA_ENTERPRISE_API_KEY?.trim()
  );
  const hasEnvV2 = Boolean(
    process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim() &&
      process.env.RECAPTCHA_SECRET_KEY?.trim()
  );

  return {
    enabled: true,
    maxFailedAttempts:
      Number.isFinite(envMax) && envMax >= 1 && envMax <= 20 ? envMax : 5,
    windowSeconds:
      Number.isFinite(envWin) && envWin >= 15 && envWin <= 3600 ? envWin : 60,
    blockAutomatedClients: false,
    blockHighRiskThreshold: 0,
    blockedIps: [],
    captchaProvider: hasEnvEnterprise
      ? "enterprise"
      : hasEnvV2
        ? "v2_checkbox"
        : "manual",
    enterpriseProjectId: "",
    enterpriseSiteKey: "",
    enterpriseApiKeyEnc: null,
    enterpriseMinScore: 0.5,
    recaptchaEnabled: hasEnvV2,
    recaptchaSiteKey: "",
    recaptchaSecretKeyEnc: null,
    updatedAt: "",
  };
}

export function normalizeIpList(rawList: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of rawList) {
    for (const part of entry.split(/[\n,;]+/)) {
      const cleaned = part.trim().toLowerCase();
      if (!cleaned || cleaned.length > 64) continue;
      if (!seen.has(cleaned)) {
        seen.add(cleaned);
        out.push(cleaned);
      }
    }
  }
  return out.slice(0, 200);
}

export function isIpBlocked(ipAddress: string, blockedIps: string[]): boolean {
  if (!ipAddress || blockedIps.length === 0) return false;
  const normalized = ipAddress.trim().toLowerCase();
  return blockedIps.some((ip) => ip.trim().toLowerCase() === normalized);
}

export async function getStoredFraudDefense(): Promise<StoredFraudDefense> {
  const defaults = getDefaultStored();
  if (!appEnv.DATABASE_URL) return defaults;
  try {
    const db = getDb();
    const row = await db.systemSetting.findUnique({
      where: { key: FRAUD_DEFENSE_KEY },
    });
    if (!row?.value) return defaults;
    const parsed = JSON.parse(row.value) as Partial<StoredFraudDefense>;
    const inferredProvider: CaptchaProviderMode = parsed.captchaProvider
      ? parsed.captchaProvider
      : parsed.recaptchaEnabled
        ? "v2_checkbox"
        : defaults.captchaProvider;

    return {
      ...defaults,
      ...parsed,
      captchaProvider: inferredProvider,
      enterpriseMinScore:
        typeof parsed.enterpriseMinScore === "number" &&
        parsed.enterpriseMinScore >= 0.1 &&
        parsed.enterpriseMinScore <= 0.95
          ? parsed.enterpriseMinScore
          : 0.5,
      blockedIps: Array.isArray(parsed.blockedIps)
        ? normalizeIpList(
            parsed.blockedIps.filter((v): v is string => typeof v === "string")
          )
        : [],
    };
  } catch {
    return defaults;
  }
}

export async function saveStoredFraudDefense(
  next: StoredFraudDefense
): Promise<void> {
  const db = getDb();
  const payload: StoredFraudDefense = {
    ...next,
    blockedIps: normalizeIpList(next.blockedIps),
    updatedAt: new Date().toISOString(),
  };
  await db.systemSetting.upsert({
    where: { key: FRAUD_DEFENSE_KEY },
    update: { value: JSON.stringify(payload) },
    create: { key: FRAUD_DEFENSE_KEY, value: JSON.stringify(payload) },
  });
}

export async function getResolvedFraudDefense(
  prefetchedStored?: StoredFraudDefense
): Promise<ResolvedFraudDefense> {
  const stored = prefetchedStored ?? (await getStoredFraudDefense());

  // Enterprise (Google Cloud Fraud Defense)
  const envEntProject = process.env.RECAPTCHA_ENTERPRISE_PROJECT_ID?.trim() || "";
  const envEntSiteKey = process.env.RECAPTCHA_ENTERPRISE_SITE_KEY?.trim() || "";
  const envEntApiKey = process.env.RECAPTCHA_ENTERPRISE_API_KEY?.trim() || "";
  const dbEntApiKey = stored.enterpriseApiKeyEnc
    ? decryptSecret(stored.enterpriseApiKeyEnc) || ""
    : "";

  const hasDbEnt = Boolean(
    stored.enterpriseProjectId.trim() ||
      stored.enterpriseSiteKey.trim() ||
      dbEntApiKey
  );
  const enterpriseProjectId =
    stored.enterpriseProjectId.trim() || envEntProject;
  const enterpriseSiteKey = stored.enterpriseSiteKey.trim() || envEntSiteKey;
  const enterpriseApiKey = dbEntApiKey || envEntApiKey;
  const enterpriseSource: "db" | "env" | "none" = hasDbEnt
    ? "db"
    : envEntProject || envEntSiteKey || envEntApiKey
      ? "env"
      : "none";
  const enterpriseActive = Boolean(
    stored.captchaProvider === "enterprise" &&
      enterpriseProjectId &&
      enterpriseSiteKey &&
      enterpriseApiKey
  );

  // Classic reCAPTCHA v2 Checkbox
  const envSiteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim() || "";
  const envSecret = process.env.RECAPTCHA_SECRET_KEY?.trim() || "";
  const dbSecret = stored.recaptchaSecretKeyEnc
    ? decryptSecret(stored.recaptchaSecretKeyEnc) || ""
    : "";

  const hasDbRecaptcha = Boolean(stored.recaptchaSiteKey.trim() || dbSecret);
  const recaptchaSiteKey = stored.recaptchaSiteKey.trim() || envSiteKey;
  const recaptchaSecretKey = dbSecret || envSecret;
  const recaptchaSource: "db" | "env" | "none" = hasDbRecaptcha
    ? "db"
    : envSiteKey || envSecret
      ? "env"
      : "none";
  const recaptchaActive = Boolean(
    stored.captchaProvider === "v2_checkbox" &&
      recaptchaSiteKey &&
      recaptchaSecretKey
  );

  const captchaMode: CaptchaProviderMode = enterpriseActive
    ? "enterprise"
    : recaptchaActive
      ? "v2_checkbox"
      : "manual";

  return {
    enabled: stored.enabled,
    maxFailedAttempts: stored.maxFailedAttempts,
    windowSeconds: stored.windowSeconds,
    blockAutomatedClients: stored.blockAutomatedClients,
    blockHighRiskThreshold: stored.blockHighRiskThreshold,
    blockedIps: stored.blockedIps,
    captchaProvider: stored.captchaProvider,
    captchaMode,
    enterpriseProjectId,
    enterpriseSiteKey,
    enterpriseApiKey,
    enterpriseMinScore: stored.enterpriseMinScore,
    enterpriseActive,
    enterpriseSource,
    recaptchaEnabled: stored.captchaProvider === "v2_checkbox",
    recaptchaSiteKey,
    recaptchaSecretKey,
    recaptchaActive,
    recaptchaSource,
  };
}

export async function getPublicFraudDefenseView(): Promise<PublicFraudDefenseView> {
  const stored = await getStoredFraudDefense();
  const resolved = await getResolvedFraudDefense(stored);
  return {
    enabled: resolved.enabled,
    maxFailedAttempts: resolved.maxFailedAttempts,
    windowSeconds: resolved.windowSeconds,
    blockAutomatedClients: resolved.blockAutomatedClients,
    blockHighRiskThreshold: resolved.blockHighRiskThreshold,
    blockedIps: resolved.blockedIps,
    captchaProvider: resolved.captchaProvider,
    captchaMode: resolved.captchaMode,
    enterpriseProjectId: resolved.enterpriseProjectId,
    enterpriseSiteKey: resolved.enterpriseSiteKey,
    hasEnterpriseApiKey: Boolean(resolved.enterpriseApiKey),
    enterpriseMinScore: resolved.enterpriseMinScore,
    enterpriseActive: resolved.enterpriseActive,
    enterpriseSource: resolved.enterpriseSource,
    recaptchaEnabled: resolved.recaptchaEnabled,
    recaptchaSiteKey: resolved.recaptchaSiteKey,
    hasRecaptchaSecret: Boolean(resolved.recaptchaSecretKey),
    recaptchaActive: resolved.recaptchaActive,
    recaptchaSource: resolved.recaptchaSource,
    updatedAt: stored.updatedAt,
  };
}

export { encryptSecret };
