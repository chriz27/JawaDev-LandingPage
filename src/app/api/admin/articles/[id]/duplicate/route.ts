import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { logAuditEvent } from "@/lib/audit";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.ARTICLES_WRITE)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  const db = getDb();
  const source = await db.article.findUnique({ where: { id } });
  if (!source) {
    return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
  }

  const suffix = Date.now().toString(36).slice(-4);
  const newSlug = `${source.slug.slice(0, 90)}-copy-${suffix}`;

  const duplicated = await db.article.create({
    data: {
      title: `${source.title} (Salinan)`,
      slug: newSlug,
      excerpt: source.excerpt,
      contentRaw: source.contentRaw,
      contentHtml: source.contentHtml,
      categoryId: source.categoryId,
      tagsJson: source.tagsJson ?? [],
      thumbnailUrl: source.thumbnailUrl,
      readingMinutes: source.readingMinutes,
      publishStatus: "draft",
      authorId: admin.id,
    },
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "info",
    module: "articles",
    action: "article_duplicated",
    details: `Artikel "${source.title}" diduplikasi menjadi "${duplicated.title}" (Draft).`,
    actorId: admin.id,
    targetType: "Article",
    targetId: duplicated.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true, article: duplicated }, { status: 201 });
}
