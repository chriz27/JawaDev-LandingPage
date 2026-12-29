import crypto from "crypto";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";

export type AnalyticsRange = "daily" | "weekly" | "monthly";

export const analyticsPayloadSchema = z.object({
  path: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine(
      (p) => p.startsWith("/") && !p.startsWith("/admin") && !p.startsWith("/api"),
      { message: "Hanya halaman publik yang dicatat." }
    ),
  targetType: z.enum(["page", "project", "article"]).default("page"),
  targetId: z.string().max(64).optional(),
});

/**
 * Hash anonim harian (SHA-256 dari IP + User-Agent + tanggal + salt)
 * sehingga tidak pernah menyimpan IP mentah di tabel analitik.
 */
export function buildVisitorHash(
  ipAddress: string,
  userAgent: string,
  dateIsoDay: string
): string {
  const salt = process.env.AUTH_SECRET || "jawadev-analytics-salt";
  return crypto
    .createHash("sha256")
    .update(`${ipAddress}|${userAgent}|${dateIsoDay}|${salt}`)
    .digest("hex")
    .slice(0, 32);
}

export interface AnalyticsBucket {
  label: string;
  count: number;
}

/**
 * Mengelompokkan array timestamp event ke dalam bucket Harian (7 hari),
 * Mingguan (4 minggu), atau Bulanan (6 bulan).
 */
export function aggregateAnalyticsBuckets(
  timestamps: Date[],
  range: AnalyticsRange,
  now = new Date()
): AnalyticsBucket[] {
  if (range === "daily") {
    const days: Array<{ key: string; label: string; count: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setUTCHours(0, 0, 0, 0);
      d.setUTCDate(d.getUTCDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("id-ID", {
        weekday: "short",
        timeZone: "UTC",
      });
      days.push({ key, label, count: 0 });
    }
    const map = new Map(days.map((d) => [d.key, d]));
    for (const ts of timestamps) {
      const bucket = map.get(ts.toISOString().slice(0, 10));
      if (bucket) bucket.count += 1;
    }
    return days.map(({ label, count }) => ({ label, count }));
  }

  if (range === "weekly") {
    const buckets: AnalyticsBucket[] = [
      { label: "Minggu -3", count: 0 },
      { label: "Minggu -2", count: 0 },
      { label: "Minggu -1", count: 0 },
      { label: "Minggu Ini", count: 0 },
    ];
    const msPerWeek = 7 * 24 * 60 * 60 * 1000;
    for (const ts of timestamps) {
      const diffWeeks = Math.floor((now.getTime() - ts.getTime()) / msPerWeek);
      if (diffWeeks >= 0 && diffWeeks < 4) {
        buckets[3 - diffWeeks].count += 1;
      }
    }
    return buckets;
  }

  // monthly (6 bulan terakhir, UTC-safe)
  const months: Array<{ key: string; label: string; count: number }> = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("id-ID", {
      month: "short",
      timeZone: "UTC",
    });
    months.push({ key, label, count: 0 });
  }
  const map = new Map(months.map((m) => [m.key, m]));
  for (const ts of timestamps) {
    const key = `${ts.getUTCFullYear()}-${String(ts.getUTCMonth() + 1).padStart(2, "0")}`;
    const bucket = map.get(key);
    if (bucket) bucket.count += 1;
  }
  return months.map(({ label, count }) => ({ label, count }));
}

function calcTrendPct(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current > 0 ? 100 : null;
  }
  return Math.round(((current - previous) / previous) * 100);
}

export async function getDashboardAnalytics(range: AnalyticsRange) {
  if (!appEnv.DATABASE_URL) {
    return {
      buckets: aggregateAnalyticsBuckets([], range),
      totalInRange: 0,
      trendRangePct: null as number | null,
      total30d: 0,
      trend30dPct: null as number | null,
      topProjects: [],
      topArticles: [],
    };
  }

  const db = getDb();
  const now = new Date();
  const lookbackDays = range === "daily" ? 7 : range === "weekly" ? 28 : 180;
  const msPerDay = 24 * 60 * 60 * 1000;
  const since = new Date(now.getTime() - lookbackDays * msPerDay);
  const prevSince = new Date(now.getTime() - lookbackDays * 2 * msPerDay);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * msPerDay);
  const sixtyDaysAgo = new Date(now.getTime() - 60 * msPerDay);

  const [
    rangeEvents,
    prevRangeCount,
    total30d,
    prev30d,
    projectViews,
    articleViews,
    projects,
    articles,
  ] = await Promise.all([
    db.analyticsEvent.findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true },
    }),
    db.analyticsEvent.count({
      where: { createdAt: { gte: prevSince, lt: since } },
    }),
    db.analyticsEvent.count({
      where: { createdAt: { gte: thirtyDaysAgo } },
    }),
    db.analyticsEvent.count({
      where: { createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } },
    }),
    db.analyticsEvent.groupBy({
      by: ["targetId"],
      where: {
        targetType: "project",
        targetId: { not: null },
        createdAt: { gte: thirtyDaysAgo },
      },
      _count: { _all: true },
    }),
    db.analyticsEvent.groupBy({
      by: ["targetId"],
      where: {
        targetType: "article",
        targetId: { not: null },
        createdAt: { gte: thirtyDaysAgo },
      },
      _count: { _all: true },
    }),
    db.project.findMany({
      where: { publishStatus: { not: "trash" } },
      select: {
        id: true,
        title: true,
        slug: true,
        repoLabel: true,
        thumbnailUrl: true,
        lifecycleStatus: true,
        version: true,
        favoritesCount: true,
      },
      take: 30,
    }),
    db.article.findMany({
      where: { publishStatus: { not: "trash" } },
      select: {
        id: true,
        title: true,
        slug: true,
        publishStatus: true,
        favoritesCount: true,
        category: { select: { name: true } },
      },
      take: 30,
    }),
  ]);

  const projViewMap = new Map(
    projectViews.map((v) => [v.targetId ?? "", v._count._all])
  );
  const artViewMap = new Map(
    articleViews.map((v) => [v.targetId ?? "", v._count._all])
  );

  const topProjects = projects
    .map((p) => ({ ...p, views30d: projViewMap.get(p.id) ?? 0 }))
    .sort((a, b) => b.views30d - a.views30d || b.favoritesCount - a.favoritesCount)
    .slice(0, 20);

  const topArticles = articles
    .map((a) => ({ ...a, views30d: artViewMap.get(a.id) ?? 0 }))
    .sort((a, b) => b.views30d - a.views30d || b.favoritesCount - a.favoritesCount)
    .slice(0, 20);

  const buckets = aggregateAnalyticsBuckets(
    rangeEvents.map((e) => e.createdAt),
    range,
    now
  );

  return {
    buckets,
    totalInRange: rangeEvents.length,
    trendRangePct: calcTrendPct(rangeEvents.length, prevRangeCount),
    total30d,
    trend30dPct: calcTrendPct(total30d, prev30d),
    topProjects,
    topArticles,
  };
}
