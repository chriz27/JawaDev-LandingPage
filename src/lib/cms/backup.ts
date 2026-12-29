import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const FULL_BACKUP_SCHEMA_VERSION = 2;

export const fullBackupDataSchema = z.object({
  permissions: z.array(z.record(z.string(), z.unknown())).default([]),
  roles: z.array(z.record(z.string(), z.unknown())).default([]),
  rolePermissions: z.array(z.record(z.string(), z.unknown())).default([]),
  adminUsers: z.array(z.record(z.string(), z.unknown())).default([]),
  siteSettings: z.array(z.record(z.string(), z.unknown())).default([]),
  systemSettings: z.array(z.record(z.string(), z.unknown())).default([]),
  pages: z.array(z.record(z.string(), z.unknown())).default([]),
  pageSections: z.array(z.record(z.string(), z.unknown())).default([]),
  articleCategories: z.array(z.record(z.string(), z.unknown())).default([]),
  projects: z.array(z.record(z.string(), z.unknown())).default([]),
  projectChangelogs: z.array(z.record(z.string(), z.unknown())).default([]),
  articles: z.array(z.record(z.string(), z.unknown())).default([]),
  contentMedia: z.array(z.record(z.string(), z.unknown())).default([]),
  analyticsEvents: z.array(z.record(z.string(), z.unknown())).default([]),
  auditLogs: z.array(z.record(z.string(), z.unknown())).default([]),
});

export const fullBackupPayloadSchema = z.object({
  schemaVersion: z.literal(FULL_BACKUP_SCHEMA_VERSION),
  backupType: z.literal("full"),
  exportedAt: z.string().min(10),
  exportedBy: z.string().min(1),
  appVersion: z.string().min(1),
  integrity: z.object({
    algorithm: z.literal("sha256"),
    checksum: z.string().length(64),
  }),
  counts: z.record(z.string(), z.number()),
  data: fullBackupDataSchema,
});

export type FullBackupData = z.infer<typeof fullBackupDataSchema>;
export type FullBackupPayload = z.infer<typeof fullBackupPayloadSchema>;

/**
 * Menghitung checksum SHA-256 deterministik atas payload data backup.
 */
export function computeBackupChecksum(data: FullBackupData): string {
  const serialized = JSON.stringify(data);
  return createHash("sha256").update(serialized, "utf8").digest("hex");
}

/**
 * Memverifikasi keutuhan checksum SHA-256 berkas backup secara timing-safe.
 */
export function verifyBackupChecksum(payload: FullBackupPayload): boolean {
  const expected = computeBackupChecksum(payload.data);
  const actual = payload.integrity.checksum;
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(
    Buffer.from(expected, "utf8"),
    Buffer.from(actual, "utf8")
  );
}
