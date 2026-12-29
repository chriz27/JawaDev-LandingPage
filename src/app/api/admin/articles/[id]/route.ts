import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import {
  canHardDeleteContent,
  canTransitionContentStatus,
  hasPermission,
  PERMISSIONS,
} from "@/lib/auth/permissions";
import {
  articlePayloadSchema,
  estimateReadingMinutes,
} from "@/lib/cms/validation";
import { renderSafeMarkdown } from "@/lib/content/markdown";
import { logAuditEvent } from "@/lib/audit";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.ARTICLES_WRITE)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  const db = getDb();
  const current = await db.article.findUnique({ where: { id } });
  if (!current) {
    return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
  }

  if (admin.roleSlug === "editor" && current.authorId !== admin.id) {
    return NextResponse.json(
      { error: "Editor hanya dapat mengubah artikel yang dibuatnya sendiri." },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  if (body.action === "restore") {
    if (!canTransitionContentStatus(admin.roleSlug, current.publishStatus, "draft")) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin memulihkan artikel dari Trash." },
        { status: 403 }
      );
    }

    const restored = await db.article.update({
      where: { id },
      data: { publishStatus: "draft", deletedAt: null },
    });

    const { ipAddress, userAgent } = await getRequestMeta();
    await logAuditEvent({
      category: "audit_admin",
      level: "info",
      module: "articles",
      action: "article_restored",
      details: `Artikel "${restored.title}" dipulihkan ke Draft.`,
      actorId: admin.id,
      targetType: "Article",
      targetId: restored.id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ ok: true, article: restored });
  }

  const parsed = articlePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data artikel tidak valid." },
      { status: 400 }
    );
  }

  if (
    !canTransitionContentStatus(
      admin.roleSlug,
      current.publishStatus,
      parsed.data.publishStatus
    )
  ) {
    return NextResponse.json(
      {
        error: `Peran ${admin.roleName} tidak diizinkan mengubah status dari ${current.publishStatus} ke ${parsed.data.publishStatus}.`,
      },
      { status: 403 }
    );
  }

  const slugConflict = await db.article.findFirst({
    where: { slug: parsed.data.slug, id: { not: id } },
    select: { id: true },
  });
  if (slugConflict) {
    return NextResponse.json(
      { error: "Slug artikel sudah digunakan oleh artikel lain." },
      { status: 409 }
    );
  }

  const { html } = renderSafeMarkdown(parsed.data.contentRaw);
  const readingMinutes =
    parsed.data.readingMinutes ?? estimateReadingMinutes(parsed.data.contentRaw);

  const updated = await db.article.update({
    where: { id },
    data: {
      title: parsed.data.title,
      slug: parsed.data.slug,
      excerpt: parsed.data.excerpt,
      contentRaw: parsed.data.contentRaw,
      contentHtml: html,
      categoryId: parsed.data.categoryId,
      tagsJson: parsed.data.tags,
      thumbnailUrl: parsed.data.thumbnailUrl || null,
      readingMinutes,
      publishStatus: parsed.data.publishStatus,
      scheduledAt: parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : null,
      publishedAt:
        parsed.data.publishStatus === "publish"
          ? current.publishedAt ?? new Date()
          : current.publishedAt,
      deletedAt: parsed.data.publishStatus === "trash" ? new Date() : null,
    },
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: parsed.data.publishStatus === "publish" ? "publish" : "audit_admin",
    level: "info",
    module: "articles",
    action: "article_updated",
    details: `Artikel "${updated.title}" diperbarui (status: ${updated.publishStatus})`,
    actorId: admin.id,
    targetType: "Article",
    targetId: updated.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true, article: updated });
}

export async function DELETE(request: Request, context: RouteContext) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }

  const { id } = await context.params;
  const url = new URL(request.url);
  const isHard = url.searchParams.get("hard") === "true";

  const db = getDb();
  const current = await db.article.findUnique({ where: { id } });
  if (!current) {
    return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  if (isHard) {
    if (
      !canHardDeleteContent(admin.roleSlug) ||
      !hasPermission(admin.permissions, PERMISSIONS.ARTICLES_DELETE)
    ) {
      return NextResponse.json(
        { error: "Hanya Superadmin yang dapat menghapus artikel secara permanen." },
        { status: 403 }
      );
    }

    await db.article.delete({ where: { id } });
    await logAuditEvent({
      category: "audit_admin",
      level: "warning",
      module: "articles",
      action: "article_hard_deleted",
      details: `Artikel "${current.title}" dihapus permanen.`,
      actorId: admin.id,
      targetType: "Article",
      targetId: id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ ok: true, deleted: "hard" });
  }

  if (!canTransitionContentStatus(admin.roleSlug, current.publishStatus, "trash")) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin memindahkan artikel ke Trash." },
      { status: 403 }
    );
  }

  await db.article.update({
    where: { id },
    data: { publishStatus: "trash", deletedAt: new Date() },
  });

  await logAuditEvent({
    category: "audit_admin",
    level: "info",
    module: "articles",
    action: "article_trashed",
    details: `Artikel "${current.title}" dipindahkan ke Trash.`,
    actorId: admin.id,
    targetType: "Article",
    targetId: id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true, deleted: "trash" });
}
