import Link from "next/link";
import type { AuditCategory, Prisma } from "@prisma/client";
import { AdminPanelShell } from "@/components/admin/AdminPanelShell";
import { LogConfigForm } from "@/components/admin/LogConfigForm";
import { Card } from "@/components/ui/Card";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

interface AdminLogsPageProps {
  searchParams: Promise<{ category?: string; q?: string; page?: string }>;
}

const CATEGORIES: Array<{ key: string; label: string }> = [
  { key: "", label: "Semua" },
  { key: "audit_admin", label: "Audit Admin" },
  { key: "publish", label: "Publish" },
  { key: "info", label: "Info" },
  { key: "auth", label: "Auth" },
  { key: "warning", label: "Peringatan" },
];

export default async function AdminLogsPage({ searchParams }: AdminLogsPageProps) {
  const admin = await requireAdmin(PERMISSIONS.LOGS_VIEW);
  const params = await searchParams;

  const categoryParam = params.category ?? "";
  const query = params.q?.trim() ?? "";
  const page = Math.max(1, Number(params.page) || 1);
  const pageSize = 20;

  const validCategories: AuditCategory[] = [
    "audit_admin",
    "publish",
    "info",
    "auth",
    "warning",
  ];
  const activeCategory = validCategories.includes(categoryParam as AuditCategory)
    ? (categoryParam as AuditCategory)
    : undefined;

  const db = getDb();
  const where: Prisma.AuditLogWhereInput = {
    ...(activeCategory ? { category: activeCategory } : {}),
    ...(query
      ? {
          OR: [
            { action: { contains: query, mode: "insensitive" } },
            { details: { contains: query, mode: "insensitive" } },
            { module: { contains: query, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, logs, sysRows] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { actor: { select: { username: true } } },
    }),
    db.systemSetting.findMany({
      where: { key: { in: ["audit_log_enabled", "audit_log_retention_days"] } },
    }),
  ]);

  const sysMap = new Map(sysRows.map((r) => [r.key, r.value]));
  const canExport = hasPermission(admin.permissions, PERMISSIONS.LOGS_EXPORT);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const exportQuery = activeCategory ? `&category=${activeCategory}` : "";

  return (
    <AdminPanelShell
      admin={admin}
      activeNav="logs"
      title="Log & Audit Sistem"
      badge={`${total} entri`}
      headerAction={
        canExport ? (
          <div className="flex gap-2">
            <a
              href={`/api/admin/logs/export?format=csv${exportQuery}`}
              className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs font-semibold hover:border-secondary"
            >
              Ekspor CSV
            </a>
            <a
              href={`/api/admin/logs/export?format=json${exportQuery}`}
              className="rounded-[10px] bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary hover:opacity-90"
            >
              Ekspor JSON
            </a>
          </div>
        ) : null
      }
    >
      <div className="mx-auto max-w-6xl space-y-5">
        {canExport ? (
          <LogConfigForm
            initialEnabled={sysMap.get("audit_log_enabled") !== "false"}
            initialRetentionDays={
              Number(sysMap.get("audit_log_retention_days")) || 90
            }
          />
        ) : null}

        <Card className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const active = categoryParam === cat.key;
              const href = cat.key ? `/admin/logs?category=${cat.key}` : "/admin/logs";
              return (
                <Link
                  key={cat.key || "all"}
                  href={href}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-primary text-on-primary"
                      : "border border-outline-variant bg-surface-low text-on-surface-variant hover:border-secondary"
                  }`}
                >
                  {cat.label}
                </Link>
              );
            })}
          </div>

          <form action="/admin/logs" method="GET" className="flex gap-2">
            {categoryParam ? (
              <input type="hidden" name="category" value={categoryParam} />
            ) : null}
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Cari aksi, modul, atau rincian log..."
              className="flex-1 rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-[10px] bg-secondary px-4 py-2 text-sm font-semibold text-on-secondary"
            >
              Filter
            </button>
          </form>
        </Card>

        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-outline-variant/70 bg-surface-low uppercase text-on-surface-variant">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Kategori / Level</th>
                <th className="px-4 py-3">Modul &amp; Aksi</th>
                <th className="px-4 py-3">Aktor / IP</th>
                <th className="px-4 py-3">Rincian &amp; Meta Deteksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/50">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-sm text-on-surface-variant"
                  >
                    Belum ada catatan log untuk filter ini.
                  </td>
                </tr>
              ) : (
                logs.map((l) => {
                  const metaObj =
                    l.metaJson && typeof l.metaJson === "object"
                      ? (l.metaJson as {
                          detection?: {
                            riskLevel?: string;
                            riskScore?: number;
                            riskFlags?: string[];
                          };
                          client?: {
                            deviceType?: string;
                            browser?: string;
                            os?: string;
                          };
                          network?: {
                            country?: string | null;
                            city?: string | null;
                          };
                        })
                      : null;
                  const riskLevel = metaObj?.detection?.riskLevel;
                  const riskScore = metaObj?.detection?.riskScore;
                  const riskFlags = metaObj?.detection?.riskFlags ?? [];

                  return (
                    <tr key={l.id} className="align-top hover:bg-surface-low/60">
                      <td className="whitespace-nowrap px-4 py-3 font-code text-on-surface-variant">
                        {l.createdAt.toLocaleString("id-ID")}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          <span className="rounded-full border border-outline-variant bg-surface-low px-2 py-0.5 font-code font-semibold">
                            {l.category} · {l.level}
                          </span>
                          {riskLevel ? (
                            <span
                              className={`rounded-full px-2 py-0.5 font-code text-[10px] font-semibold uppercase ${
                                riskLevel === "high"
                                  ? "bg-error-container text-on-error-container"
                                  : riskLevel === "medium"
                                    ? "bg-[var(--status-progress-bg)] text-[var(--status-progress)] dark:bg-amber-950/60 dark:text-amber-300"
                                    : "bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
                              }`}
                            >
                              risk: {riskLevel} ({riskScore ?? 0})
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-code font-semibold text-primary">
                        {l.module}/{l.action}
                      </td>
                      <td className="px-4 py-3 font-code text-on-surface">
                        <p>@{l.actor?.username ?? "system"}</p>
                        {l.ipAddress ? (
                          <p className="text-[11px] text-on-surface-variant">
                            {l.ipAddress}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-on-surface-variant">
                        <p>{l.details}</p>
                        {metaObj ? (
                          <div className="mt-1.5 space-y-1">
                            {metaObj.client ? (
                              <p className="font-code text-[11px] text-on-surface-variant">
                                {metaObj.client.deviceType} ·{" "}
                                {metaObj.client.browser} · {metaObj.client.os}
                                {metaObj.network?.country
                                  ? ` · ${[metaObj.network.city, metaObj.network.country].filter(Boolean).join(", ")}`
                                  : ""}
                              </p>
                            ) : null}
                            {riskFlags.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {riskFlags.map((flag) => (
                                  <span
                                    key={flag}
                                    className="rounded bg-surface-low px-1.5 py-0.5 font-code text-[10px] text-primary"
                                  >
                                    {flag}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                            <details className="pt-0.5">
                              <summary className="cursor-pointer font-code text-[11px] font-semibold text-secondary hover:underline">
                                Lihat Meta Login (JSON)
                              </summary>
                              <pre className="mt-1.5 max-h-56 overflow-auto rounded-[10px] border border-outline-variant/70 bg-[#0B0D11] p-3 font-code text-[11px] leading-relaxed text-[#E4E2E5]">
                                {JSON.stringify(l.metaJson, null, 2)}
                              </pre>
                            </details>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </Card>

        {totalPages > 1 ? (
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>
              Halaman {page} dari {totalPages}
            </span>
            <div className="flex gap-2">
              {page > 1 ? (
                <Link
                  href={`/admin/logs?${new URLSearchParams({
                    ...(categoryParam ? { category: categoryParam } : {}),
                    ...(query ? { q: query } : {}),
                    page: String(page - 1),
                  }).toString()}`}
                  className="rounded-[8px] border border-outline-variant px-3 py-1.5 font-semibold"
                >
                  ← Sebelumnya
                </Link>
              ) : null}
              {page < totalPages ? (
                <Link
                  href={`/admin/logs?${new URLSearchParams({
                    ...(categoryParam ? { category: categoryParam } : {}),
                    ...(query ? { q: query } : {}),
                    page: String(page + 1),
                  }).toString()}`}
                  className="rounded-[8px] border border-outline-variant px-3 py-1.5 font-semibold"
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
