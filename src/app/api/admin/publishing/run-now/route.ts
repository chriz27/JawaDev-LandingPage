import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { promoteScheduledContent } from "@/lib/cms/publishing";

export async function POST() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }

  const canRun =
    hasPermission(admin.permissions, PERMISSIONS.PROJECTS_PUBLISH) ||
    hasPermission(admin.permissions, PERMISSIONS.ARTICLES_PUBLISH);

  if (!canRun) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin menjalankan promosi jadwal publikasi." },
      { status: 403 }
    );
  }

  const result = await promoteScheduledContent(new Date(), admin.id);
  return NextResponse.json({ ok: true, ...result });
}
