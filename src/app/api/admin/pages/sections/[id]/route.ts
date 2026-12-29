import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import {
  getDefaultSectionPayload,
  isSystemDefaultSection,
  sanitizeSectionHtml,
  sectionUpdateSchema,
  type SectionType,
} from "@/lib/cms/sections";
import { logAuditEvent } from "@/lib/audit";
import { revalidatePublicContent } from "@/lib/public/cache";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.PAGES_MANAGE)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  const db = getDb();
  const current = await db.pageSection.findUnique({ where: { id } });
  if (!current) {
    return NextResponse.json({ error: "Section tidak ditemukan." }, { status: 404 });
  }

  if (
    current.type === "custom_html" &&
    !hasPermission(admin.permissions, PERMISSIONS.PAGES_CUSTOM_HTML)
  ) {
    return NextResponse.json(
      { error: "Hanya Superadmin yang dapat mengubah Blok HTML Kustom." },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  // Reset ke bawaan
  if (body.action === "reset") {
    const defaults = getDefaultSectionPayload(
      current.type as SectionType,
      current.key
    );
    const reset = await db.pageSection.update({
      where: { id },
      data: {
        contentJson: defaults.contentJson as Prisma.InputJsonValue,
        customHtmlSanitized: defaults.customHtmlSanitized,
      },
    });
    await logAuditEvent({
      category: "audit_admin",
      level: "info",
      module: "pages",
      action: "section_reset",
      details: `Section "${reset.name}" direset ke bawaan.`,
      actorId: admin.id,
      targetType: "PageSection",
      targetId: reset.id,
      ipAddress,
      userAgent,
    });
    revalidatePath("/", "layout");
    revalidatePath("/");
    return NextResponse.json({ ok: true, section: reset });
  }

  // Toggle cepat aktif/nonaktif
  if (typeof body.toggleActive === "boolean") {
    const toggled = await db.pageSection.update({
      where: { id },
      data: { isActive: body.toggleActive },
    });
    await logAuditEvent({
      category: "audit_admin",
      level: "info",
      module: "pages",
      action: "section_toggled",
      details: `Section "${toggled.name}" diubah menjadi ${toggled.isActive ? "aktif" : "nonaktif"}.`,
      actorId: admin.id,
      targetType: "PageSection",
      targetId: toggled.id,
      ipAddress,
      userAgent,
    });
    revalidatePath("/", "layout");
    revalidatePath("/");
    return NextResponse.json({ ok: true, section: toggled });
  }

  const parsed = sectionUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data section tidak valid." },
      { status: 400 }
    );
  }

  const sanitizedHtml =
    current.type === "custom_html"
      ? sanitizeSectionHtml(parsed.data.customHtml ?? "")
      : current.customHtmlSanitized;

  const updated = await db.pageSection.update({
    where: { id },
    data: {
      name: parsed.data.name,
      position: parsed.data.position,
      isActive: parsed.data.isActive,
      ...(parsed.data.contentJson !== undefined
        ? { contentJson: parsed.data.contentJson as Prisma.InputJsonValue }
        : {}),
      customHtmlSanitized: sanitizedHtml,
    },
  });

  // Sinkronkan 12 link sosial media dari section sys_contact ke SiteSetting
  // agar Navbar (tombol GitHub) dan Mode Maintenance ikut memakai link terbaru
  if (
    current.key === "sys_contact" &&
    parsed.data.contentJson &&
    typeof parsed.data.contentJson.socialLinks === "object" &&
    parsed.data.contentJson.socialLinks !== null &&
    !Array.isArray(parsed.data.contentJson.socialLinks)
  ) {
    const allowedSocialKeys = [
      "social_instagram",
      "social_youtube",
      "social_x",
      "social_reddit",
      "social_github",
      "social_tiktok",
      "social_facebook",
      "social_discord",
      "social_telegram",
      "social_whatsapp",
      "social_gmail",
      "social_linkedin",
    ];
    const socialObj = parsed.data.contentJson.socialLinks as Record<
      string,
      unknown
    >;
    const upserts = allowedSocialKeys
      .filter((k) => typeof socialObj[k] === "string")
      .map((k) => {
        const val = (socialObj[k] as string).trim();
        return db.siteSetting.upsert({
          where: { key: k },
          update: { value: val },
          create: { key: k, value: val },
        });
      });
    if (upserts.length > 0) {
      await db.$transaction(upserts);
    }
  }

  // Sinkronkan status tampil/sembunyi section dari Daftar Menu Navigasi (sys_navbar)
  // ke tabel PageSection agar sinkron 100% dengan Susunan Layout & Section Landing Page
  if (
    current.key === "sys_navbar" &&
    parsed.data.sectionVisibilityMap &&
    Object.keys(parsed.data.sectionVisibilityMap).length > 0
  ) {
    const visibilityUpdates = Object.entries(parsed.data.sectionVisibilityMap)
      .filter(
        ([secKey, val]) =>
          typeof val === "boolean" &&
          secKey !== "sys_navbar" &&
          secKey !== "sys_footer"
      )
      .map(([secKey, val]) =>
        db.pageSection.updateMany({
          where: { pageId: current.pageId, key: secKey },
          data: { isActive: val },
        })
      );
    if (visibilityUpdates.length > 0) {
      await db.$transaction(visibilityUpdates);
    }
  }

  await logAuditEvent({
    category: "publish",
    level: "info",
    module: "pages",
    action: "section_updated",
    details: `Section "${updated.name}" diperbarui (posisi: ${updated.position}, aktif: ${updated.isActive}).`,
    actorId: admin.id,
    targetType: "PageSection",
    targetId: updated.id,
    ipAddress,
    userAgent,
  });

  revalidatePublicContent();
  revalidatePath("/", "layout");
  revalidatePath("/");

  return NextResponse.json({ ok: true, section: updated });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.PAGES_MANAGE)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  const db = getDb();
  const current = await db.pageSection.findUnique({ where: { id } });
  if (!current) {
    return NextResponse.json({ error: "Section tidak ditemukan." }, { status: 404 });
  }

  if (isSystemDefaultSection(current)) {
    return NextResponse.json(
      {
        error:
          "Section bawaan sistem tidak dapat dihapus, hanya dapat digeser atau disembunyikan.",
      },
      { status: 400 }
    );
  }

  if (
    current.type === "custom_html" &&
    !hasPermission(admin.permissions, PERMISSIONS.PAGES_CUSTOM_HTML)
  ) {
    return NextResponse.json(
      { error: "Hanya Superadmin yang dapat menghapus Blok HTML Kustom." },
      { status: 403 }
    );
  }

  await db.pageSection.delete({ where: { id } });

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "warning",
    module: "pages",
    action: "section_deleted",
    details: `Section "${current.name}" dihapus dari landing page.`,
    actorId: admin.id,
    targetType: "PageSection",
    targetId: id,
    ipAddress,
    userAgent,
  });

  revalidatePublicContent();
  revalidatePath("/", "layout");
  revalidatePath("/");

  return NextResponse.json({ ok: true });
}
