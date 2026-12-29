import { notFound } from "next/navigation";
import { AdminPanelShell } from "@/components/admin/AdminPanelShell";
import { ArticleForm } from "@/components/admin/ArticleForm";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { parseStringArray } from "@/lib/public/queries";

export const dynamic = "force-dynamic";

interface EditArticlePageProps {
  params: Promise<{ id: string }>;
}

export default async function EditArticlePage({ params }: EditArticlePageProps) {
  const admin = await requireAdmin(PERMISSIONS.ARTICLES_WRITE);
  const { id } = await params;
  const db = getDb();

  const [article, categories] = await Promise.all([
    db.article.findUnique({ where: { id } }),
    db.articleCategory.findMany({
      orderBy: { sortOrder: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  if (!article) notFound();
  if (admin.roleSlug === "editor" && article.authorId !== admin.id) {
    notFound();
  }

  const canPublish = hasPermission(
    admin.permissions,
    PERMISSIONS.ARTICLES_PUBLISH
  );

  return (
    <AdminPanelShell
      admin={admin}
      activeNav="articles"
      title={`Edit Artikel: ${article.title}`}
    >
      <ArticleForm
        mode="edit"
        canPublish={canPublish}
        categories={categories}
        initialValues={{
          id: article.id,
          title: article.title,
          slug: article.slug,
          excerpt: article.excerpt,
          contentRaw: article.contentRaw,
          categoryId: article.categoryId,
          tagsText: parseStringArray(article.tagsJson).join(", "),
          thumbnailUrl: article.thumbnailUrl ?? "",
          publishStatus:
            article.publishStatus === "trash" ? "draft" : article.publishStatus,
          scheduledAt: article.scheduledAt
            ? article.scheduledAt.toISOString().slice(0, 16)
            : "",
        }}
      />
    </AdminPanelShell>
  );
}
