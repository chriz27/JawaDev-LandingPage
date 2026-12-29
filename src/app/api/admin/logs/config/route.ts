import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { logAuditEvent } from "@/lib/audit";

const logConfigSchema = z.object({
  enabled: z.boolean(),
  retentionDays: z.coerce.number().int().min(7).max(3650),
});

export async function PATCH(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.LOGS_EXPORT)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = logConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Konfigurasi retensi log tidak valid (7 - 3650 hari)." },
      { status: 400 }
    );
  }

  const db = getDb();
  await db.$transaction([
    db.systemSetting.upsert({
      where: { key: "audit_log_enabled" },
      update: { value: String(parsed.data.enabled) },
      create: { key: "audit_log_enabled", value: String(parsed.data.enabled) },
    }),
    db.systemSetting.upsert({
      where: { key: "audit_log_retention_days" },
      update: { value: String(parsed.data.retentionDays) },
      create: {
        key: "audit_log_retention_days",
        value: String(parsed.data.retentionDays),
      },
    }),
  ]);

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "security",
    module: "logs",
    action: "log_config_updated",
    details: `Konfigurasi log diperbarui (aktif: ${parsed.data.enabled}, retensi: ${parsed.data.retentionDays} hari).`,
    actorId: admin.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true });
}
