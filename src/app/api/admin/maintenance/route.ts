import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { logAuditEvent } from "@/lib/audit";
import { revalidatePublicContent } from "@/lib/public/cache";

const maintenanceSchema = z.object({
  enabled: z.boolean(),
  message: z.string().trim().min(10, "Pesan minimal 10 karakter.").max(500),
});

export async function PATCH(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.MAINTENANCE_MANAGE)) {
    return NextResponse.json(
      { error: "Hanya Superadmin yang dapat mengubah Mode Maintenance." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = maintenanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data maintenance tidak valid." },
      { status: 400 }
    );
  }

  const db = getDb();
  await db.$transaction([
    db.systemSetting.upsert({
      where: { key: "maintenance_mode" },
      update: { value: String(parsed.data.enabled) },
      create: { key: "maintenance_mode", value: String(parsed.data.enabled) },
    }),
    db.systemSetting.upsert({
      where: { key: "maintenance_message" },
      update: { value: parsed.data.message },
      create: { key: "maintenance_message", value: parsed.data.message },
    }),
  ]);

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "warning",
    level: "security",
    module: "maintenance",
    action: parsed.data.enabled ? "maintenance_enabled" : "maintenance_disabled",
    details: `Mode maintenance ${parsed.data.enabled ? "DIAKTIFKAN" : "DINONAKTIFKAN"} oleh @${admin.username}.`,
    actorId: admin.id,
    ipAddress,
    userAgent,
  });

  revalidatePublicContent();
  return NextResponse.json({ ok: true });
}
