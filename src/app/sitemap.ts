import type { MetadataRoute } from "next";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";
import { buildPublicVisibilityWhere } from "@/lib/public/queries";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let baseUrl = appEnv.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");

  if (appEnv.DATABASE_URL) {
    try {
      const db = getDb();
      const rows = await db.siteSetting.findMany({
        where: { key: { in: ["site_url", "seo_enable_sitemap"] } },
      });
      const map = new Map(rows.map((r) => [r.key, r.value]));
      if (map.get("seo_enable_sitemap") === "false") {
        return [];
      }
      if (map.get("site_url")) {
        baseUrl = map.get("site_url")!.replace(/\/+$/, "");
      }
    } catch {
      // Fallback aman
    }
  }

  const entries: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/proyek`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
  ];

  if (!appEnv.DATABASE_URL) {
    return entries;
  }

  try {
    const db = getDb();
    const visibility = buildPublicVisibilityWhere();

    const [projects, articles] = await Promise.all([
      db.project.findMany({
        where: visibility,
        select: { slug: true, updatedAt: true },
        take: 500,
      }),
      db.article.findMany({
        where: visibility,
        select: { slug: true, updatedAt: true },
        take: 500,
      }),
    ]);

    for (const p of projects) {
      entries.push({
        url: `${baseUrl}/proyek/${p.slug}`,
        lastModified: p.updatedAt,
        changeFrequency: "monthly",
        priority: 0.8,
      });
    }

    for (const a of articles) {
      entries.push({
        url: `${baseUrl}/blog/${a.slug}`,
        lastModified: a.updatedAt,
        changeFrequency: "monthly",
        priority: 0.8,
      });
    }
  } catch {
    // Kembalikan static base routes jika DB belum tersedia saat build
  }

  return entries;
}
