import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import {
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

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.ARTICLES_READ)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const db = getDb();
  const articles = await db.article.findMany({
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { category: { select: { name: true, slug: true } } },
  });

  return NextResponse.json({ ok: true, articles });
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.ARTICLES_WRITE)) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin membuat artikel." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = articlePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data artikel tidak valid." },
      { status: 400 }
    );
  }

  if (!canTransitionContentStatus(admin.roleSlug, "draft", parsed.data.publishStatus)) {
    return NextResponse.json(
      {
        error: `Peran ${admin.roleName} tidak diizinkan menyimpan artikel dengan status ${parsed.data.publishStatus}.`,
      },
      { status: 403 }
    );
  }

  const db = getDb();
  const existing = await db.article.findUnique({
    where: { slug: parsed.data.slug },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      { error: "Slug artikel sudah digunakan. Gunakan slug lain yang unik." },
      { status: 409 }
    );
  }

  const { html } = renderSafeMarkdown(parsed.data.contentRaw);
  const readingMinutes =
    parsed.data.readingMinutes ?? estimateReadingMinutes(parsed.data.contentRaw);

  const created = await db.article.create({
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
      publishedAt: parsed.data.publishStatus === "publish" ? new Date() : null,
      deletedAt: parsed.data.publishStatus === "trash" ? new Date() : null,
      authorId: admin.id,
    },
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: parsed.data.publishStatus === "publish" ? "publish" : "audit_admin",
    level: "info",
    module: "articles",
    action: "article_created",
    details: `Artikel "${created.title}" dibuat (status: ${created.publishStatus})`,
    actorId: admin.id,
    targetType: "Article",
    targetId: created.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true, article: created }, { status: 201 });
}
