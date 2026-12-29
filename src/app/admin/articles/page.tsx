import Link from "next/link";
import type { ContentPublishStatus, Prisma } from "@prisma/client";
import { AdminPanelShell } from "@/components/admin/AdminPanelShell";
import { ContentRowActions } from "@/components/admin/ContentRowActions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  canHardDeleteContent,
  canTransitionContentStatus,
  hasPermission,
  PERMISSIONS,
} from "@/lib/auth/permissions";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

interface AdminArticlesPageProps {
  searchParams: Promise<{
    status?: string;
    q?: string;
    category?: string;
    sort?: string;
    page?: string;
  }>;
}

const STATUS_TABS: Array<{ key: string; label: string }> = [
  { key: "", label: "Semua" },
  { key: "publish", label: "Publish" },
  { key: "draft", label: "Draft" },
  { key: "pending", label: "Pending" },
  { key: "schedule", label: "Schedule" },
  { key: "trash", label: "Trash" },
];

export default async function AdminArticlesPage({
  searchParams,
}: AdminArticlesPageProps) {
  const admin = await requireAdmin(PERMISSIONS.ARTICLES_READ);
  const params = await searchParams;

  const statusFilter = params.status ?? "";
  const query = params.q?.trim() ?? "";
  const categoryId = params.category ?? "";
  const sort = params.sort ?? "newest";
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = 10;

  const validStatuses: ContentPublishStatus[] = [
    "publish",
    "draft",
    "pending",
    "schedule",
    "trash",
  ];
  const activeStatus = validStatuses.includes(
    statusFilter as ContentPublishStatus
  )
    ? (statusFilter as ContentPublishStatus)
    : undefined;

  const db = getDb();
  const baseWhere: Prisma.ArticleWhereInput =
    admin.roleSlug === "editor" ? { authorId: admin.id } : {};

  const where: Prisma.ArticleWhereInput = {
    ...baseWhere,
    ...(activeStatus
      ? { publishStatus: activeStatus }
      : { publishStatus: { not: "trash" } }),
    ...(categoryId ? { categoryId } : {}),
    ...(query
      ? {
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { slug: { contains: query, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const orderBy: Prisma.ArticleOrderByWithRelationInput =
    sort === "oldest"
      ? { createdAt: "asc" }
      : sort === "title"
        ? { title: "asc" }
        : { updatedAt: "desc" };

  const [categories, grouped, total, articles] = await Promise.all([
    db.articleCategory.findMany({ orderBy: { sortOrder: "asc" } }),
    db.article.groupBy({
      by: ["publishStatus"],
      where: baseWhere,
      _count: { _all: true },
    }),
    db.article.count({ where }),
    db.article.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { category: { select: { name: true } } },
    }),
  ]);

  const counts: Record<string, number> = {
    "": 0,
    publish: 0,
    draft: 0,
    pending: 0,
    schedule: 0,
    trash: 0,
  };
  for (const row of grouped) {
    counts[row.publishStatus] = row._count._all;
    if (row.publishStatus !== "trash") {
      counts[""] += row._count._all;
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const canWrite = hasPermission(admin.permissions, PERMISSIONS.ARTICLES_WRITE);
  const canTrash = canTransitionContentStatus(admin.roleSlug, "draft", "trash");
  const canHardDelete =
    canHardDeleteContent(admin.roleSlug) &&
    hasPermission(admin.permissions, PERMISSIONS.ARTICLES_DELETE);

  return (
    <AdminPanelShell
      admin={admin}
      activeNav="articles"
      title="Kelola Artikel"
      badge={`${counts[""]} aktif`}
      headerAction={
        canWrite ? (
          <Button href="/admin/articles/new" variant="primary">
            + Tambah Artikel
          </Button>
        ) : null
      }
    >
      <div className="mx-auto max-w-6xl space-y-5">
        <Card className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap gap-2">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.key;
              const qs = new URLSearchParams();
              if (tab.key) qs.set("status", tab.key);
              if (query) qs.set("q", query);
              if (categoryId) qs.set("category", categoryId);
              const href = qs.toString()
                ? `/admin/articles?${qs.toString()}`
                : "/admin/articles";
              return (
                <Link
                  key={tab.key || "all"}
                  href={href}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-primary text-on-primary"
                      : "border border-outline-variant bg-surface-low text-on-surface-variant hover:border-secondary"
                  }`}
                >
                  {tab.label} ({counts[tab.key] ?? 0})
                </Link>
              );
            })}
          </div>

          <form
            action="/admin/articles"
            method="GET"
            className="flex flex-wrap items-center gap-2"
          >
            {statusFilter ? (
              <input type="hidden" name="status" value={statusFilter} />
            ) : null}
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Cari judul atau slug artikel..."
              className="min-w-[200px] flex-1 rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
            />
            <select
              name="category"
              defaultValue={categoryId}
              className="rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
            >
              <option value="">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <select
              name="sort"
              defaultValue={sort}
              className="rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
            >
              <option value="newest">Terbaru Diubah</option>
              <option value="oldest">Terlama</option>
              <option value="title">Judul (A-Z)</option>
            </select>
            <button
              type="submit"
              className="rounded-[10px] bg-secondary px-4 py-2 text-sm font-semibold text-on-secondary hover:opacity-90"
            >
              Terapkan
            </button>
          </form>
        </Card>

        {articles.length === 0 ? (
          <Card className="py-12 text-center">
            <p className="font-heading text-lg font-semibold text-primary">
              Belum ada artikel di tampilan ini.
            </p>
            <p className="mt-1 text-sm text-on-surface-variant">
              Mulai tulis artikel baru atau ubah filter pencarian Anda.
            </p>
          </Card>
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-outline-variant/70 bg-surface-low text-xs uppercase text-on-surface-variant">
                <tr>
                  <th className="px-4 py-3">Artikel</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Status CMS</th>
                  <th className="px-4 py-3">Diperbarui</th>
                  <th className="px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/50">
                {articles.map((a) => (
                  <tr key={a.id} className="hover:bg-surface-low/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-on-surface">{a.title}</p>
                      <p className="font-code text-xs text-on-surface-variant">
                        /blog/{a.slug}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-primary-container px-2.5 py-0.5 text-xs font-semibold text-on-primary-container">
                        {a.category.name}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-outline-variant bg-surface-low px-2.5 py-0.5 font-code text-xs font-semibold uppercase text-on-surface">
                        {a.publishStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-code text-xs text-on-surface-variant">
                      {a.updatedAt.toLocaleDateString("id-ID")}
                    </td>
                    <td className="px-4 py-3">
                      <ContentRowActions
                        resource="articles"
                        id={a.id}
                        slug={a.slug}
                        title={a.title}
                        publishStatus={a.publishStatus}
                        canWrite={canWrite}
                        canTrash={canTrash}
                        canHardDelete={canHardDelete}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}

        {totalPages > 1 ? (
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>
              Halaman {page} dari {totalPages} ({total} artikel)
            </span>
            <div className="flex gap-2">
              {page > 1 ? (
                <Link
                  href={`/admin/articles?${new URLSearchParams({
                    ...(statusFilter ? { status: statusFilter } : {}),
                    ...(query ? { q: query } : {}),
                    ...(categoryId ? { category: categoryId } : {}),
                    sort,
                    page: String(page - 1),
                  }).toString()}`}
                  className="rounded-[8px] border border-outline-variant bg-surface-card px-3 py-1.5 font-semibold text-on-surface"
                >
                  ← Sebelumnya
                </Link>
              ) : null}
              {page < totalPages ? (
                <Link
                  href={`/admin/articles?${new URLSearchParams({
                    ...(statusFilter ? { status: statusFilter } : {}),
                    ...(query ? { q: query } : {}),
                    ...(categoryId ? { category: categoryId } : {}),
                    sort,
                    page: String(page + 1),
                  }).toString()}`}
                  className="rounded-[8px] border border-outline-variant bg-surface-card px-3 py-1.5 font-semibold text-on-surface"
                >
                  Berikutnya →
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </AdminPanelShell>
  );
}
