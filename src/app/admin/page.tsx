import Link from "next/link";
import { AdminPanelShell } from "@/components/admin/AdminPanelShell";
import { DashboardRankTables } from "@/components/admin/DashboardRankTables";
import { VisitorAreaChart } from "@/components/admin/VisitorAreaChart";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { UserAvatar } from "@/components/ui/UserAvatar";
import {
  getDashboardAnalytics,
  type AnalyticsRange,
} from "@/lib/analytics/tracker";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

interface AdminDashboardPageProps {
  searchParams: Promise<{ range?: string }>;
}

const RANGE_TABS: Array<{ key: AnalyticsRange; label: string }> = [
  { key: "daily", label: "Harian" },
  { key: "weekly", label: "Mingguan" },
  { key: "monthly", label: "Bulanan" },
];

function mapAuditTag(action: string): { tag: string; colorClass: string } {
  const lower = action.toLowerCase();
  if (lower.includes("login") || lower.includes("auth")) {
    return { tag: "OK", colorClass: "text-[#CCFBF1]" };
  }
  if (lower.includes("publish") || lower.includes("cron")) {
    return { tag: "PUB", colorClass: "text-emerald-400" };
  }
  if (lower.includes("sync") || lower.includes("update") || lower.includes("edit")) {
    return { tag: "SYNC", colorClass: "text-[#B3C5FF]" };
  }
  if (lower.includes("draft") || lower.includes("create")) {
    return { tag: "DRAFT", colorClass: "text-[#FEF3C7]" };
  }
  if (lower.includes("delete") || lower.includes("fail") || lower.includes("revoke")) {
    return { tag: "WARN", colorClass: "text-[#FFB4AB]" };
  }
  return { tag: "SYS", colorClass: "text-[#B4C6F4]" };
}

function formatTrendBadge(pct: number | null): {
  text: string;
  positive: boolean;
} | null {
  if (pct === null) return null;
  if (pct > 0) return { text: `+${pct}%`, positive: true };
  if (pct < 0) return { text: `${pct}%`, positive: false };
  return { text: "0%", positive: true };
}

export default async function AdminDashboardPage({
  searchParams,
}: AdminDashboardPageProps) {
  const admin = await requireAdmin(PERMISSIONS.DASHBOARD_VIEW);
  const params = await searchParams;
  const range: AnalyticsRange =
    params.range === "weekly" || params.range === "monthly"
      ? params.range
      : "daily";

  const db = getDb();

  const [
    projectGroups,
    publishedProjectsWithGithub,
    publishedProjectCount,
    articleCount,
    publishedArticleCount,
    analytics,
    recentLogs,
  ] = await Promise.all([
    db.project.groupBy({
      by: ["lifecycleStatus"],
      where: { publishStatus: { not: "trash" } },
      _count: { _all: true },
    }),
    db.project.count({
      where: {
        publishStatus: "publish",
        githubUrl: { not: null },
      },
    }),
    db.project.count({ where: { publishStatus: "publish" } }),
    db.article.count({ where: { publishStatus: { not: "trash" } } }),
    db.article.count({ where: { publishStatus: "publish" } }),
    getDashboardAnalytics(range),
    db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        action: true,
        details: true,
        createdAt: true,
      },
    }),
  ]);

  const lifecycleMap = new Map(
    projectGroups.map((g) => [g.lifecycleStatus, g._count._all])
  );
  const projectCount = projectGroups.reduce((acc, g) => acc + g._count._all, 0);
  const rilisCount = lifecycleMap.get("rilis") ?? 0;
  const progresCount = lifecycleMap.get("progres") ?? 0;
  const updateCount = lifecycleMap.get("update") ?? 0;
  const planCount = lifecycleMap.get("plan") ?? 0;

  const projectBreakdownParts = [
    rilisCount > 0 ? `${rilisCount} Rilis` : null,
    updateCount > 0 ? `${updateCount} Update` : null,
    progresCount > 0 ? `${progresCount} Progres` : null,
    planCount > 0 ? `${planCount} Plan` : null,
  ].filter(Boolean);

  const githubCoveragePct =
    publishedProjectCount > 0
      ? Math.round((publishedProjectsWithGithub / publishedProjectCount) * 100)
      : 0;

  const rangeTrend = formatTrendBadge(analytics.trendRangePct);
  const monthlyTrendText =
    analytics.trend30dPct === null
      ? "Periode 30 hari terakhir"
      : analytics.trend30dPct >= 0
        ? `+${analytics.trend30dPct}% dibanding 30 hari lalu`
        : `${analytics.trend30dPct}% dibanding 30 hari lalu`;

  const canAddProject = hasPermission(
    admin.permissions,
    PERMISSIONS.PROJECTS_WRITE
  );

  return (
    <AdminPanelShell
      admin={admin}
      activeNav="dashboard"
      title="Dashboard CMS"
      badge="Online"
      headerAction={
        canAddProject ? (
          <Button href="/admin/projects/new" variant="primary">
            + Tambah Proyek
          </Button>
        ) : null
      }
    >
      <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
        {/* Greeting Bar (Mobile: Halo, Arya | Desktop: Hallo, Arya (Superadmin)) */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <UserAvatar
              src={admin.avatarUrl}
              alt={`Avatar ${admin.name}`}
              size="md"
            />
            <div className="min-w-0">
              <p className="truncate font-heading text-base font-bold text-primary md:text-xl">
                <span className="md:hidden">Halo, {admin.name}</span>
                <span className="hidden md:inline">
                  Hallo, {admin.name} ({admin.roleName})
                </span>
              </p>
              <p className="truncate font-code text-[11px] text-on-surface-variant md:text-xs">
                {admin.username}@jawadev · Online
              </p>
            </div>
          </div>
          {canAddProject ? (
            <Link
              href="/admin/projects/new"
              className="inline-flex h-10 shrink-0 items-center rounded-[12px] bg-primary px-3.5 text-xs font-semibold text-on-primary transition-opacity hover:opacity-90 md:hidden"
            >
              + Tambah
            </Link>
          ) : null}
        </div>

        {/* 4 KPI Cards (2x2 on Mobile, 4 cols on Desktop — Stitch Style) */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Card className="space-y-1.5 p-4 sm:space-y-2 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-on-surface-variant">
                Total WebApp
              </p>
              <span className="hidden text-secondary sm:inline" aria-hidden="true">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                  <path d="m3.3 7 8.7 5 8.7-5" />
                  <path d="M12 22V12" />
                </svg>
              </span>
            </div>
            <p className="font-heading text-2xl font-bold text-primary sm:text-3xl">
              {projectCount}
            </p>
            <p className="text-[11px] text-on-surface-variant sm:text-xs">
              {projectBreakdownParts.length > 0
                ? projectBreakdownParts.join(" · ")
                : "Belum ada proyek"}
            </p>
          </Card>

          <Card className="space-y-1.5 p-4 sm:space-y-2 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-on-surface-variant">
                <span className="sm:hidden">Artikel</span>
                <span className="hidden sm:inline">Artikel Panduan</span>
              </p>
              <span className="hidden text-secondary sm:inline" aria-hidden="true">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                  <path d="M14 2v6h6" />
                  <path d="M16 13H8" />
                  <path d="M16 17H8" />
                </svg>
              </span>
            </div>
            <p className="font-heading text-2xl font-bold text-primary sm:text-3xl">
              {articleCount}
            </p>
            <p className="text-[11px] text-on-surface-variant sm:text-xs">
              {publishedArticleCount} Terbit ·{" "}
              {Math.max(0, articleCount - publishedArticleCount)} Draf
            </p>
          </Card>

          <Card className="space-y-1.5 p-4 sm:space-y-2 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-on-surface-variant">
                Sinkron GitHub
              </p>
              <span className="hidden text-[var(--status-release)] sm:inline" aria-hidden="true">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                  <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                  <path d="M16 16h5v5" />
                </svg>
              </span>
            </div>
            <p className="font-heading text-2xl font-bold text-primary sm:text-3xl">
              {githubCoveragePct}%
            </p>
            <p className="text-[11px] text-on-surface-variant sm:text-xs">
              {publishedProjectsWithGithub} repo aktif
            </p>
          </Card>

          <Card className="space-y-1.5 p-4 sm:space-y-2 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-on-surface-variant">
                <span className="sm:hidden">Kunjungan</span>
                <span className="hidden sm:inline">Kunjungan Bulan Ini</span>
              </p>
              <span className="hidden text-secondary sm:inline" aria-hidden="true">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                  <polyline points="16 7 22 7 22 13" />
                </svg>
              </span>
            </div>
            <p className="font-heading text-2xl font-bold text-primary sm:text-3xl">
              {analytics.total30d.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-on-surface-variant sm:text-xs">
              {monthlyTrendText}
            </p>
          </Card>
        </div>

        {/* Statistik Pengunjung — Area/Line Chart SVG */}
        <Card className="space-y-4 sm:space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-0.5">
              <div className="flex items-center justify-between gap-2 sm:justify-start">
                <h2 className="font-heading text-lg font-bold text-primary">
                  Statistik Pengunjung
                </h2>
                {rangeTrend ? (
                  <span
                    className={`rounded-full px-2 py-0.5 font-code text-[11px] font-semibold ${
                      rangeTrend.positive
                        ? "bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
                        : "bg-error-container text-on-error-container"
                    }`}
                  >
                    {rangeTrend.text}
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-on-surface-variant">
                Total {analytics.totalInRange.toLocaleString("id-ID")}{" "}
                pengunjung ·{" "}
                {range === "daily"
                  ? "7 hari terakhir"
                  : range === "weekly"
                    ? "4 minggu terakhir"
                    : "6 bulan terakhir"}
              </p>
            </div>

            <div className="grid w-full grid-cols-3 gap-1 rounded-[12px] border border-outline-variant bg-surface-low p-1 sm:inline-flex sm:w-auto">
              {RANGE_TABS.map((t) => {
                const active = range === t.key;
                return (
                  <Link
                    key={t.key}
                    href={`/admin?range=${t.key}`}
                    className={`rounded-[8px] px-3 py-1.5 text-center text-xs font-semibold transition-colors ${
                      active
                        ? "bg-primary-container text-secondary"
                        : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {t.label}
                  </Link>
                );
              })}
            </div>
          </div>

          <VisitorAreaChart buckets={analytics.buckets} />
        </Card>

        {/* Rank Portofolio & Rank Blog Interaktif */}
        <DashboardRankTables
          projects={analytics.topProjects}
          articles={analytics.topArticles}
        />

        {/* Log Aktivitas CMS — Standalone Dark Terminal Widget (Stitch Style) */}
        <section
          aria-label="Log Aktivitas CMS"
          className="overflow-hidden rounded-[16px] border border-[#232732] bg-[#0B0D11] text-[#E4E2E5] shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#232732] px-5 py-3 font-code text-xs">
            <span className="font-semibold text-[#B4C6F4]">
              Log Aktivitas CMS
            </span>
            <div className="flex items-center gap-3 text-[11px] text-[#8F9099]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>admin • aktif</span>
              </span>
              <Link
                href="/admin/logs"
                className="text-[#B3C5FF] transition-colors hover:text-white"
              >
                Log Lengkap →
              </Link>
            </div>
          </div>

          <div className="space-y-2 p-5 font-code text-xs leading-relaxed">
            {recentLogs.length === 0 ? (
              <p className="text-[#8F9099]">
                [INFO] Belum ada aktivitas tercatat pada audit log.
              </p>
            ) : (
              recentLogs.map((log) => {
                const { tag, colorClass } = mapAuditTag(log.action);
                return (
                  <p key={log.id} className="break-words text-[#E4E2E5]">
                    <span className={`font-semibold ${colorClass}`}>
                      [{tag}]
                    </span>{" "}
                    <span>{log.details}</span>
                  </p>
                );
              })
            )}

            <p className="pt-2 text-[#B3C5FF]">
              <span>{admin.username}@jawadev-cms:~$</span>{" "}
              <span
                aria-hidden="true"
                className="inline-block h-3.5 w-2 animate-pulse bg-[#CCFBF1] align-middle"
              />
            </p>
          </div>
        </section>
      </div>
    </AdminPanelShell>
  );
}
