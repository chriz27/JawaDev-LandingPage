import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import {
  SITE_SETTING_GROUPS,
  siteSettingsSchema,
  type SiteSettingsInput,
} from "@/lib/cms/settings";
import { logAuditEvent } from "@/lib/audit";
import { revalidatePublicContent } from "@/lib/public/cache";

export async function PATCH(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.SETTINGS_MANAGE)) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin mengubah pengaturan situs." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = siteSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Data pengaturan situs tidak valid.",
      },
      { status: 400 }
    );
  }

  const db = getDb();
  const entries = Object.entries(parsed.data) as Array<
    [keyof SiteSettingsInput, string]
  >;

  await db.$transaction(
    entries.map(([key, value]) =>
      db.siteSetting.upsert({
        where: { key },
        update: { value, group: SITE_SETTING_GROUPS[key] },
        create: { key, value, group: SITE_SETTING_GROUPS[key] },
      })
    )
  );

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "info",
    module: "settings",
    action: "site_settings_updated",
    details: `Pengaturan identitas & link sosial situs diperbarui oleh @${admin.username}.`,
    actorId: admin.id,
    ipAddress,
    userAgent,
  });

  revalidatePublicContent();
  return NextResponse.json({ ok: true });
}
