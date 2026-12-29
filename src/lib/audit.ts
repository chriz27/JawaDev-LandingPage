import type { AuditCategory, AuditLevel, Prisma } from "@prisma/client";
import { getDb } from "@/lib/db";

const SENSITIVE_PATTERN =
  /(password|passwd|secret|token|authorization|cookie)\s*[:=]\s*[^\s,;]+/gi;

const SENSITIVE_KEY_PATTERN =
  /(password|passwd|secret|token|authorization|cookie|hash)/i;

/**
 * Pastikan tidak ada password, token, atau secret yang pernah tercatat ke audit log.
 */
export function sanitizeAuditDetails(details: string): string {
  return details.replace(SENSITIVE_PATTERN, "$1=[REDACTED]").slice(0, 1000);
}

/**
 * Redaksi rekursif untuk metadata JSON agar kunci sensitif tidak pernah tersimpan.
 */
export function sanitizeAuditMeta(
  value: unknown,
  depth = 0
): Prisma.InputJsonValue | undefined {
  if (depth > 5 || value === undefined) return undefined;
  if (value === null) return null as unknown as Prisma.InputJsonValue;
  if (typeof value === "string") {
    return sanitizeAuditDetails(value);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .slice(0, 30)
      .map((item) => sanitizeAuditMeta(item, depth + 1) ?? null);
  }
  if (typeof value === "object") {
    const out: Record<string, Prisma.InputJsonValue | null> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        const cleaned = sanitizeAuditMeta(v, depth + 1);
        if (cleaned !== undefined) {
          out[k] = cleaned;
        }
      }
    }
    return out as Prisma.InputJsonValue;
  }
  return undefined;
}

export interface LogAuditInput {
  category: AuditCategory;
  level?: AuditLevel;
  module: string;
  action: string;
  details: string;
  actorId?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  meta?: Record<string, unknown> | null;
}

export async function logAuditEvent(input: LogAuditInput): Promise<void> {
  try {
    const db = getDb();
    const cleanedMeta = input.meta ? sanitizeAuditMeta(input.meta) : undefined;
    await db.auditLog.create({
      data: {
        category: input.category,
        level: input.level ?? "info",
        module: input.module,
        action: input.action,
        details: sanitizeAuditDetails(input.details),
        actorId: input.actorId ?? null,
        targetType: input.targetType ?? null,
        targetId: input.targetId ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent?.slice(0, 255) ?? null,
        ...(cleanedMeta !== undefined ? { metaJson: cleanedMeta } : {}),
      },
    });
  } catch {
    // Jangan menjatuhkan request utama hanya karena audit log gagal menulis
  }
}
