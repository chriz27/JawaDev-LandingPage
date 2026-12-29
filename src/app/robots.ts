import type { MetadataRoute } from "next";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  let baseUrl = appEnv.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  let allowIndex = true;
  let enableSitemap = true;

  if (appEnv.DATABASE_URL) {
    try {
      const db = getDb();
      const rows = await db.siteSetting.findMany({
        where: {
          key: { in: ["site_url", "seo_allow_index", "seo_enable_sitemap"] },
        },
      });
      const map = new Map(rows.map((r) => [r.key, r.value]));
      if (map.get("site_url")) {
        baseUrl = map.get("site_url")!.replace(/\/+$/, "");
      }
      if (map.get("seo_allow_index") === "false") allowIndex = false;
      if (map.get("seo_enable_sitemap") === "false") enableSitemap = false;
    } catch {
      // Fallback aman
    }
  }

  if (!allowIndex) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin/", "/meadmin", "/api/", "/maintenance"],
      },
    ],
    ...(enableSitemap ? { sitemap: `${baseUrl}/sitemap.xml` } : {}),
  };
}
