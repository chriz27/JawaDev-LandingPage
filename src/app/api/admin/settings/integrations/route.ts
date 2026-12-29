import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { clearGeminiQuotaStatus } from "@/lib/cms/ai-quota";
import {
  ALLOWED_GEMINI_MODELS,
  encryptSecret,
  getPublicIntegrationsView,
  getResolvedIntegrations,
  getStoredIntegrations,
  saveStoredIntegrations,
} from "@/lib/cms/integrations";

const updateIntegrationSchema = z.discriminatedUnion("provider", [
  z.object({
    provider: z.literal("google"),
    enabled: z.boolean(),
    clientId: z.string().trim().max(200),
    clientSecret: z.string().trim().max(255).optional(),
    allowedDomain: z.string().trim().max(120).optional().default(""),
    clearSecret: z.boolean().optional(),
  }),
  z.object({
    provider: z.literal("github"),
    enabled: z.boolean(),
    clientId: z.string().trim().max(200),
    clientSecret: z.string().trim().max(255).optional(),
    apiToken: z.string().trim().max(255).optional(),
    username: z.string().trim().max(60).optional().default(""),
    clearSecret: z.boolean().optional(),
    clearApiToken: z.boolean().optional(),
  }),
  z.object({
    provider: z.literal("gemini"),
    enabled: z.boolean(),
    apiKey: z.string().trim().max(255).optional(),
    model: z.enum(ALLOWED_GEMINI_MODELS).default("gemini-helium"),
    clearApiKey: z.boolean().optional(),
  }),
]);

const testConnectionSchema = z.object({
  provider: z.enum(["google", "github", "gemini"]),
});

export async function PATCH(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.SETTINGS_MANAGE)) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin mengubah pengaturan integrasi." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = updateIntegrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input integrasi tidak valid." },
      { status: 400 }
    );
  }

  const stored = await getStoredIntegrations();
  const payload = parsed.data;

  if (payload.provider === "google") {
    stored.googleOauth = {
      enabled: payload.enabled,
      clientId: payload.clientId,
      allowedDomain: payload.allowedDomain,
      clientSecretEnc: payload.clearSecret
        ? null
        : payload.clientSecret
          ? encryptSecret(payload.clientSecret)
          : stored.googleOauth.clientSecretEnc,
    };
  } else if (payload.provider === "github") {
    stored.githubOauth = {
      enabled: payload.enabled,
      clientId: payload.clientId,
      username: payload.username.replace(/^@/, ""),
      clientSecretEnc: payload.clearSecret
        ? null
        : payload.clientSecret
          ? encryptSecret(payload.clientSecret)
          : stored.githubOauth.clientSecretEnc,
      apiTokenEnc: payload.clearApiToken
        ? null
        : payload.apiToken
          ? encryptSecret(payload.apiToken)
          : stored.githubOauth.apiTokenEnc,
    };
  } else {
    stored.geminiAi = {
      enabled: payload.enabled,
      model: payload.model,
      apiKeyEnc: payload.clearApiKey
        ? null
        : payload.apiKey
          ? encryptSecret(payload.apiKey)
          : stored.geminiAi.apiKeyEnc,
    };
  }

  await saveStoredIntegrations(stored);

  const { ipAddress, userAgent } = await getRequestMeta();
  if (payload.provider === "gemini") {
    await clearGeminiQuotaStatus();
  }

  await logAuditEvent({
    category: "audit_admin",
    level: "security",
    module: "settings",
    action: `integration_${payload.provider}_updated`,
    details: `Pengaturan integrasi ${payload.provider.toUpperCase()} diperbarui oleh @${admin.username} (aktif=${payload.enabled}).`,
    actorId: admin.id,
    ipAddress,
    userAgent,
  });

  const view = await getPublicIntegrationsView();
  return NextResponse.json({ ok: true, integrations: view });
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.SETTINGS_MANAGE)) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin menguji koneksi integrasi." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = testConnectionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Provider tidak valid." }, { status: 400 });
  }

  const resolved = await getResolvedIntegrations();
  const startedAt = Date.now();

  // 1. Uji Koneksi Google OAuth API
  if (parsed.data.provider === "google") {
    const g = resolved.googleOauth;
    if (!g.clientId || !g.clientSecret) {
      return NextResponse.json({
        ok: false,
        connected: false,
        message: "Google Client ID dan Client Secret belum lengkap.",
      });
    }
    const validClientFormat = g.clientId.endsWith(".apps.googleusercontent.com");
    try {
      const res = await fetch(
        "https://accounts.google.com/.well-known/openid-configuration",
        { cache: "no-store" }
      );
      const latencyMs = Date.now() - startedAt;
      if (!res.ok) {
        return NextResponse.json({
          ok: false,
          connected: false,
          latencyMs,
          message: `Google OAuth endpoint mengembalikan HTTP ${res.status}.`,
        });
      }
      return NextResponse.json({
        ok: true,
        connected: true,
        latencyMs,
        message: validClientFormat
          ? `Terhubung ke Google OAuth Discovery API (${latencyMs} ms). Format Client ID valid.`
          : `Endpoint Google OAuth terjangkau (${latencyMs} ms), namun Client ID biasanya berakhiran .apps.googleusercontent.com.`,
      });
    } catch {
      return NextResponse.json({
        ok: false,
        connected: false,
        message: "Gagal menghubungi accounts.google.com dari server.",
      });
    }
  }

  // 2. Uji Koneksi GitHub OAuth & REST API
  if (parsed.data.provider === "github") {
    const gh = resolved.githubOauth;
    if (!gh.apiToken && !(gh.clientId && gh.clientSecret) && !gh.username) {
      return NextResponse.json({
        ok: false,
        connected: false,
        message:
          "Isi GitHub Client ID & Secret, Personal Access Token (PAT), atau Username GitHub terlebih dahulu.",
      });
    }

    try {
      const headers: HeadersInit = {
        Accept: "application/vnd.github+json",
        "User-Agent": "JawaDev-CMS/1.0",
        ...(gh.apiToken ? { Authorization: `Bearer ${gh.apiToken}` } : {}),
      };

      const targetUrl = gh.apiToken
        ? "https://api.github.com/user"
        : gh.username
          ? `https://api.github.com/users/${encodeURIComponent(gh.username)}`
          : "https://api.github.com/rate_limit";

      const res = await fetch(targetUrl, { headers, cache: "no-store" });
      const latencyMs = Date.now() - startedAt;
      const remaining = res.headers.get("x-ratelimit-remaining");

      if (!res.ok) {
        return NextResponse.json({
          ok: false,
          connected: false,
          latencyMs,
          message:
            res.status === 401
              ? "GitHub API Token tidak valid atau kedaluwarsa (HTTP 401)."
              : `GitHub API mengembalikan HTTP ${res.status}.`,
        });
      }

      const data = (await res.json()) as { login?: string; public_repos?: number };
      const detail = data.login
        ? `Akun @${data.login} (${data.public_repos ?? 0} repo publik)`
        : "GitHub REST API aktif";
      return NextResponse.json({
        ok: true,
        connected: true,
        latencyMs,
        message: `Terhubung! ${detail} · sisa kuota ${remaining ?? "-"}/jam (${latencyMs} ms).`,
      });
    } catch {
      return NextResponse.json({
        ok: false,
        connected: false,
        message: "Gagal menghubungi api.github.com dari server.",
      });
    }
  }

  // 3. Uji Koneksi Google AI Studio (Gemini API via @google/genai)
  const gem = resolved.geminiAi;
  if (!gem.apiKey) {
    return NextResponse.json({
      ok: false,
      connected: false,
      message: "Gemini API Key dari Google AI Studio belum diisi.",
    });
  }

  try {
    const client = new GoogleGenAI({ apiKey: gem.apiKey });
    const interaction = await client.interactions.create({
      model: gem.model,
      input: "Balas tepat satu kata: TERHUBUNG",
      store: false,
    });
    const latencyMs = Date.now() - startedAt;
    const reply = (interaction.output_text ?? "").trim().slice(0, 40);

    return NextResponse.json({
      ok: true,
      connected: true,
      latencyMs,
      message: `Gemini API terhubung! Model ${gem.model} merespons "${reply || "OK"}" (${latencyMs} ms).`,
    });
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    console.error("[integrations_test] Gemini error:", err);
    return NextResponse.json({
      ok: false,
      connected: false,
      latencyMs,
      message:
        "Koneksi Gemini gagal. Pastikan API Key valid, aktif, dan memiliki kuota.",
    });
  }
}
