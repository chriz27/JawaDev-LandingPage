import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { generateSafeSlug } from "@/lib/cms/slug";
import {
  ensureHomePageWithDefaultSections,
  getDefaultSectionPayload,
  sectionCreateSchema,
} from "@/lib/cms/sections";
import { logAuditEvent } from "@/lib/audit";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.PAGES_MANAGE)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const page = await ensureHomePageWithDefaultSections();
  const db = getDb();
  const sections = await db.pageSection.findMany({
    where: { pageId: page.id },
    orderBy: { sortOrder: "asc" },
  });

  return NextResponse.json({ ok: true, page, sections });
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.PAGES_MANAGE)) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin mengelola halaman." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = sectionCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data section tidak valid." },
      { status: 400 }
    );
  }

  if (
    parsed.data.type === "custom_html" &&
    !hasPermission(admin.permissions, PERMISSIONS.PAGES_CUSTOM_HTML)
  ) {
    return NextResponse.json(
      { error: "Hanya Superadmin yang diizinkan membuat Blok HTML Kustom." },
      { status: 403 }
    );
  }

  const page = await ensureHomePageWithDefaultSections();
  const db = getDb();
  const maxOrder = await db.pageSection.aggregate({
    where: {
      pageId: page.id,
      key: { notIn: ["sys_navbar", "sys_footer"] },
    },
    _max: { sortOrder: true },
  });

  const defaults = getDefaultSectionPayload(parsed.data.type);
  const key = `${generateSafeSlug(parsed.data.name, "section")}-${Date.now().toString(36).slice(-4)}`;

  const created = await db.pageSection.create({
    data: {
      pageId: page.id,
      key,
      name: parsed.data.name,
      type: parsed.data.type,
      position: parsed.data.position,
      contentJson: defaults.contentJson as Prisma.InputJsonValue,
      customHtmlSanitized: defaults.customHtmlSanitized,
      sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      isActive: false,
    },
  });

  revalidatePath("/", "layout");
  revalidatePath("/");

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "info",
    module: "pages",
    action: "section_created",
    details: `Section "${created.name}" (${created.type}) ditambahkan ke landing page.`,
    actorId: admin.id,
    targetType: "PageSection",
    targetId: created.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true, section: created }, { status: 201 });
}
