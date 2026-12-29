import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { sectionReorderSchema } from "@/lib/cms/sections";
import { logAuditEvent } from "@/lib/audit";

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.PAGES_MANAGE)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = sectionReorderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Daftar urutan section tidak valid." },
      { status: 400 }
    );
  }

  const db = getDb();
  const rows = await db.pageSection.findMany({
    where: { id: { in: parsed.data.orderedIds } },
    select: { id: true, key: true, position: true },
  });
  const rowById = new Map(rows.map((r) => [r.id, r]));

  let bodyOrder = 1;
  const updates = parsed.data.orderedIds
    .filter((id) => rowById.has(id))
    .map((id) => {
      const row = rowById.get(id)!;
      const isNavbar = row.key === "sys_navbar" || row.position === "layout_top";
      const isFooter =
        row.key === "sys_footer" || row.position === "layout_bottom";
      const nextSortOrder = isNavbar ? 0 : isFooter ? 999 : bodyOrder++;
      return db.pageSection.update({
        where: { id },
        data: { sortOrder: nextSortOrder },
      });
    });

  if (updates.length > 0) {
    await db.$transaction(updates);
  }

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "info",
    module: "pages",
    action: "sections_reordered",
    details: `Urutan ${updates.length} section landing page diperbarui.`,
    actorId: admin.id,
    ipAddress,
    userAgent,
  });

  revalidatePath("/", "layout");
  revalidatePath("/");

  return NextResponse.json({ ok: true });
}
