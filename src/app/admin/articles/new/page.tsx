import { AdminPanelShell } from "@/components/admin/AdminPanelShell";
import { ArticleForm } from "@/components/admin/ArticleForm";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function NewArticlePage() {
  const admin = await requireAdmin(PERMISSIONS.ARTICLES_WRITE);
  const db = getDb();
  const categories = await db.articleCategory.findMany({
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true },
  });

  const canPublish = hasPermission(
    admin.permissions,
    PERMISSIONS.ARTICLES_PUBLISH
  );

  return (
    <AdminPanelShell
      admin={admin}
      activeNav="articles"
      title="Tulis Artikel Baru"
    >
      <ArticleForm
        mode="create"
        canPublish={canPublish}
        categories={categories}
      />
    </AdminPanelShell>
  );
}
