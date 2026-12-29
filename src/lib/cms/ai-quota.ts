import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";

const QUOTA_STATE_KEY = "cms_gemini_quota_state_v1";
const DEFAULT_COOLDOWN_MS = 10 * 60 * 1000; // 10 menit

export interface GeminiQuotaStatus {
  exhausted: boolean;
  reason: string;
  resetAt: string | null;
}

export function isGeminiQuotaError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? `${err.message} ${JSON.stringify(err)}`
      : String(err ?? "");
  const lower = msg.toLowerCase();
  return (
    lower.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("limit exceeded")
  );
}

export async function getGeminiQuotaStatus(): Promise<GeminiQuotaStatus> {
  if (!appEnv.DATABASE_URL) {
    return { exhausted: false, reason: "", resetAt: null };
  }
  try {
    const db = getDb();
    const row = await db.systemSetting.findUnique({
      where: { key: QUOTA_STATE_KEY },
    });
    if (!row?.value) {
      return { exhausted: false, reason: "", resetAt: null };
    }
    const parsed = JSON.parse(row.value) as {
      resetAt?: string;
      reason?: string;
    };
    if (!parsed.resetAt) {
      return { exhausted: false, reason: "", resetAt: null };
    }
    const resetMs = Date.parse(parsed.resetAt);
    if (!Number.isFinite(resetMs) || Date.now() >= resetMs) {
      return { exhausted: false, reason: "", resetAt: null };
    }
    return {
      exhausted: true,
      reason:
        parsed.reason ||
        "Kuota Gemini AI telah habis. Tombol AI dinonaktifkan sementara.",
      resetAt: parsed.resetAt,
    };
  } catch {
    return { exhausted: false, reason: "", resetAt: null };
  }
}

export async function markGeminiQuotaExhausted(
  reason?: string,
  cooldownMs = DEFAULT_COOLDOWN_MS
): Promise<GeminiQuotaStatus> {
  const resetAt = new Date(Date.now() + cooldownMs).toISOString();
  const status: GeminiQuotaStatus = {
    exhausted: true,
    reason:
      reason ||
      "Kuota Gemini AI telah habis. Tombol AI dinonaktifkan sementara — coba lagi nanti atau ganti API Key/model di Pengaturan Situs.",
    resetAt,
  };
  if (appEnv.DATABASE_URL) {
    try {
      const db = getDb();
      await db.systemSetting.upsert({
        where: { key: QUOTA_STATE_KEY },
        update: { value: JSON.stringify(status) },
        create: { key: QUOTA_STATE_KEY, value: JSON.stringify(status) },
      });
    } catch {
      // Abaikan jika gagal menulis state
    }
  }
  return status;
}

export async function clearGeminiQuotaStatus(): Promise<void> {
  if (!appEnv.DATABASE_URL) return;
  try {
    const db = getDb();
    await db.systemSetting.deleteMany({
      where: { key: QUOTA_STATE_KEY },
    });
  } catch {
    // Abaikan
  }
}
