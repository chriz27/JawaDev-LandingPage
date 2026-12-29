import { decryptSecret, encryptSecret } from "@/lib/auth/security-prefs";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";

export const ALLOWED_GEMINI_MODELS = [
  "gemini-helium",
  "gemini-4-neon",
  "gemini-3.5-flash-lite",
] as const;

export type GeminiModelId = (typeof ALLOWED_GEMINI_MODELS)[number];

export interface StoredIntegrations {
  googleOauth: {
    enabled: boolean;
    clientId: string;
    clientSecretEnc: string | null;
    allowedDomain: string;
  };
  githubOauth: {
    enabled: boolean;
    clientId: string;
    clientSecretEnc: string | null;
    apiTokenEnc: string | null;
    username: string;
  };
  geminiAi: {
    enabled: boolean;
    apiKeyEnc: string | null;
    model: GeminiModelId;
  };
  updatedAt: string;
}

export interface ResolvedIntegrations {
  googleOauth: {
    enabled: boolean;
    clientId: string;
    clientSecret: string;
    allowedDomain: string;
    source: "db" | "env" | "none";
  };
  githubOauth: {
    enabled: boolean;
    clientId: string;
    clientSecret: string;
    apiToken: string;
    username: string;
    source: "db" | "env" | "none";
  };
  geminiAi: {
    enabled: boolean;
    apiKey: string;
    model: GeminiModelId;
    source: "db" | "env" | "none";
  };
}

export interface PublicIntegrationsView {
  googleOauth: {
    enabled: boolean;
    clientId: string;
    hasSecret: boolean;
    allowedDomain: string;
    configured: boolean;
    source: "db" | "env" | "none";
  };
  githubOauth: {
    enabled: boolean;
    clientId: string;
    hasSecret: boolean;
    hasApiToken: boolean;
    username: string;
    configured: boolean;
    source: "db" | "env" | "none";
  };
  geminiAi: {
    enabled: boolean;
    hasApiKey: boolean;
    apiKeyMasked: string;
    model: GeminiModelId;
    configured: boolean;
    source: "db" | "env" | "none";
  };
}

const INTEGRATIONS_KEY = "cms_integrations_v1";

const DEFAULT_STORED: StoredIntegrations = {
  googleOauth: {
    enabled: false,
    clientId: "",
    clientSecretEnc: null,
    allowedDomain: "",
  },
  githubOauth: {
    enabled: false,
    clientId: "",
    clientSecretEnc: null,
    apiTokenEnc: null,
    username: "",
  },
  geminiAi: {
    enabled: false,
    apiKeyEnc: null,
    model: "gemini-helium",
  },
  updatedAt: "",
};

function maskSecret(val: string): string {
  if (!val) return "";
  if (val.length <= 8) return "••••••••";
  return `${val.slice(0, 4)}••••••••${val.slice(-4)}`;
}

export async function getStoredIntegrations(): Promise<StoredIntegrations> {
  if (!appEnv.DATABASE_URL) return { ...DEFAULT_STORED };
  try {
    const db = getDb();
    const row = await db.systemSetting.findUnique({
      where: { key: INTEGRATIONS_KEY },
    });
    if (!row?.value) return { ...DEFAULT_STORED };
    const parsed = JSON.parse(row.value) as Partial<StoredIntegrations>;
    return {
      googleOauth: {
        ...DEFAULT_STORED.googleOauth,
        ...(parsed.googleOauth ?? {}),
      },
      githubOauth: {
        ...DEFAULT_STORED.githubOauth,
        ...(parsed.githubOauth ?? {}),
      },
      geminiAi: {
        ...DEFAULT_STORED.geminiAi,
        ...(parsed.geminiAi ?? {}),
      },
      updatedAt: parsed.updatedAt ?? "",
    };
  } catch {
    return { ...DEFAULT_STORED };
  }
}

export async function saveStoredIntegrations(
  next: StoredIntegrations
): Promise<void> {
  const db = getDb();
  const payload: StoredIntegrations = {
    ...next,
    updatedAt: new Date().toISOString(),
  };
  await db.systemSetting.upsert({
    where: { key: INTEGRATIONS_KEY },
    update: { value: JSON.stringify(payload) },
    create: { key: INTEGRATIONS_KEY, value: JSON.stringify(payload) },
  });
}

export async function getResolvedIntegrations(): Promise<ResolvedIntegrations> {
  const stored = await getStoredIntegrations();

  // Google OAuth: DB prioritas, fallback ke .env
  const dbGoogleSecret = stored.googleOauth.clientSecretEnc
    ? decryptSecret(stored.googleOauth.clientSecretEnc) ?? ""
    : "";
  const envGoogleId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const envGoogleSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";

  const googleClientId = stored.googleOauth.clientId.trim() || envGoogleId;
  const googleClientSecret = dbGoogleSecret || envGoogleSecret;
  const googleSource: "db" | "env" | "none" =
    stored.googleOauth.clientId.trim() || dbGoogleSecret
      ? "db"
      : envGoogleId || envGoogleSecret
        ? "env"
        : "none";

  // GitHub OAuth & API: DB prioritas, fallback ke .env
  const dbGithubSecret = stored.githubOauth.clientSecretEnc
    ? decryptSecret(stored.githubOauth.clientSecretEnc) ?? ""
    : "";
  const dbGithubToken = stored.githubOauth.apiTokenEnc
    ? decryptSecret(stored.githubOauth.apiTokenEnc) ?? ""
    : "";
  const envGithubId = process.env.GITHUB_CLIENT_ID?.trim() ?? "";
  const envGithubSecret = process.env.GITHUB_CLIENT_SECRET?.trim() ?? "";
  const envGithubToken =
    process.env.GITHUB_API_TOKEN?.trim() ||
    process.env.GITHUB_TOKEN?.trim() ||
    "";
  const envGithubUser = process.env.GITHUB_USERNAME?.trim() ?? "";

  const githubClientId = stored.githubOauth.clientId.trim() || envGithubId;
  const githubClientSecret = dbGithubSecret || envGithubSecret;
  const githubApiToken = dbGithubToken || envGithubToken;
  const githubUsername = stored.githubOauth.username.trim() || envGithubUser;
  const githubSource: "db" | "env" | "none" =
    stored.githubOauth.clientId.trim() ||
    dbGithubSecret ||
    dbGithubToken ||
    stored.githubOauth.username.trim()
      ? "db"
      : envGithubId || envGithubSecret || envGithubToken || envGithubUser
        ? "env"
        : "none";

  // Gemini AI Studio: DB prioritas, fallback ke .env
  const dbGeminiKey = stored.geminiAi.apiKeyEnc
    ? decryptSecret(stored.geminiAi.apiKeyEnc) ?? ""
    : "";
  const envGeminiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const geminiApiKey = dbGeminiKey || envGeminiKey;
  const geminiModel: GeminiModelId = ALLOWED_GEMINI_MODELS.includes(
    stored.geminiAi.model
  )
    ? stored.geminiAi.model
    : "gemini-helium";
  const geminiSource: "db" | "env" | "none" = dbGeminiKey
    ? "db"
    : envGeminiKey
      ? "env"
      : "none";

  return {
    googleOauth: {
      enabled: stored.googleOauth.enabled || Boolean(envGoogleId && envGoogleSecret),
      clientId: googleClientId,
      clientSecret: googleClientSecret,
      allowedDomain: stored.googleOauth.allowedDomain.trim(),
      source: googleSource,
    },
    githubOauth: {
      enabled:
        stored.githubOauth.enabled ||
        Boolean((envGithubId && envGithubSecret) || envGithubToken),
      clientId: githubClientId,
      clientSecret: githubClientSecret,
      apiToken: githubApiToken,
      username: githubUsername,
      source: githubSource,
    },
    geminiAi: {
      enabled: stored.geminiAi.enabled || Boolean(envGeminiKey),
      apiKey: geminiApiKey,
      model: geminiModel,
      source: geminiSource,
    },
  };
}

export async function getPublicIntegrationsView(): Promise<PublicIntegrationsView> {
  const resolved = await getResolvedIntegrations();
  return {
    googleOauth: {
      enabled: resolved.googleOauth.enabled,
      clientId: resolved.googleOauth.clientId,
      hasSecret: Boolean(resolved.googleOauth.clientSecret),
      allowedDomain: resolved.googleOauth.allowedDomain,
      configured: Boolean(
        resolved.googleOauth.clientId && resolved.googleOauth.clientSecret
      ),
      source: resolved.googleOauth.source,
    },
    githubOauth: {
      enabled: resolved.githubOauth.enabled,
      clientId: resolved.githubOauth.clientId,
      hasSecret: Boolean(resolved.githubOauth.clientSecret),
      hasApiToken: Boolean(resolved.githubOauth.apiToken),
      username: resolved.githubOauth.username,
      configured: Boolean(
        (resolved.githubOauth.clientId && resolved.githubOauth.clientSecret) ||
          resolved.githubOauth.apiToken
      ),
      source: resolved.githubOauth.source,
    },
    geminiAi: {
      enabled: resolved.geminiAi.enabled,
      hasApiKey: Boolean(resolved.geminiAi.apiKey),
      apiKeyMasked: maskSecret(resolved.geminiAi.apiKey),
      model: resolved.geminiAi.model,
      configured: Boolean(resolved.geminiAi.apiKey),
      source: resolved.geminiAi.source,
    },
  };
}

export { encryptSecret };
