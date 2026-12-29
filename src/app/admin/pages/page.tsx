import { AdminPanelShell } from "@/components/admin/AdminPanelShell";
import { PageSectionManager } from "@/components/admin/PageSectionManager";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { requireAdmin } from "@/lib/auth/session";
import { ensureHomePageWithDefaultSections } from "@/lib/cms/sections";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminPagesPage() {
  const admin = await requireAdmin(PERMISSIONS.PAGES_MANAGE);
  const db = getDb();

  const homePage = await ensureHomePageWithDefaultSections();

  const sections = await db.pageSection.findMany({
    where: { pageId: homePage.id },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      key: true,
      name: true,
      type: true,
      position: true,
      sortOrder: true,
      isActive: true,
    },
  });

  const canCustomHtml = hasPermission(
    admin.permissions,
    PERMISSIONS.PAGES_CUSTOM_HTML
  );

  return (
    <AdminPanelShell
      admin={admin}
      activeNav="pages"
      title="Kelola Halaman & Section"
      badge={`${sections.filter((s) => s.isActive).length}/${sections.length} tampil`}
    >
      <div className="mx-auto max-w-5xl">
        <PageSectionManager
          initialSections={sections}
          canCustomHtml={canCustomHtml}
        />
      </div>
    </AdminPanelShell>
  );
}
