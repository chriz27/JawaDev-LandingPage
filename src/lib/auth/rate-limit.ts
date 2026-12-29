import { getDb } from "@/lib/db";

const DEFAULT_MAX_ATTEMPTS = Number(
  process.env.LOGIN_RATE_LIMIT_MAX_ATTEMPTS ?? 5
);
const DEFAULT_WINDOW_SECONDS = Number(
  process.env.LOGIN_RATE_LIMIT_WINDOW_SECONDS ?? 60
);

export interface RateLimitDecision {
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
}

/**
 * Fungsi murni untuk menghitung status rate limit (mudah diuji di unit test).
 */
export function evaluateRateLimit(
  recentFailedCount: number,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  windowSeconds = DEFAULT_WINDOW_SECONDS
): RateLimitDecision {
  const safeMax = Math.max(1, maxAttempts);
  const safeWindow = Math.max(10, windowSeconds);
  const allowed = recentFailedCount < safeMax;

  return {
    allowed,
    remainingAttempts: Math.max(0, safeMax - recentFailedCount),
    retryAfterSeconds: allowed ? 0 : safeWindow,
  };
}

/**
 * Rate limiter berbasis PostgreSQL (aman untuk Vercel Serverless yang stateless).
 */
export async function checkLoginRateLimit(
  identifier: string,
  ipAddress: string,
  options?: { maxAttempts?: number; windowSeconds?: number }
): Promise<RateLimitDecision> {
  const db = getDb();
  const maxAttempts = options?.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const windowSeconds = options?.windowSeconds ?? DEFAULT_WINDOW_SECONDS;
  const normalizedId = identifier.trim().toLowerCase();
  const windowStart = new Date(Date.now() - windowSeconds * 1000);

  const failedCount = await db.loginAttempt.count({
    where: {
      succeeded: false,
      createdAt: { gte: windowStart },
      OR: [{ identifier: normalizedId }, { ipAddress }],
    },
  });

  return evaluateRateLimit(failedCount, maxAttempts, windowSeconds);
}

export async function recordLoginAttempt(params: {
  identifier: string;
  ipAddress: string;
  succeeded: boolean;
}): Promise<void> {
  const db = getDb();
  await db.loginAttempt.create({
    data: {
      identifier: params.identifier.trim().toLowerCase(),
      ipAddress: params.ipAddress,
      succeeded: params.succeeded,
    },
  });
}
