import { cache } from "react";
import type { Prisma, ProjectLifecycleStatus } from "@prisma/client";
import {
  DEFAULT_FOOTER_CONFIG,
  parseFooterSectionConfig,
  type FooterSectionConfig,
} from "@/components/public/PublicFooterView";
import {
  DEFAULT_NAVBAR_CONFIG,
  parseNavbarSectionConfig,
  type NavbarSectionConfig,
} from "@/components/public/PublicNavbarView";
import {
  SYSTEM_DEFAULT_SECTIONS,
  ensureHomePageWithDefaultSections,
  isLayoutChromeSection,
  isSystemDefaultSection,
} from "@/lib/cms/sections";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";
import { createPublicCachedFn } from "@/lib/public/cache";

export interface PublishableRecord {
  publishStatus: string;
  scheduledAt?: Date | null;
  deletedAt?: Date | null;
}

/**
 * Aturan visibilitas publik (murni, mudah diuji):
 * Hanya konten berstatus `publish`, atau `schedule` yang waktunya sudah lewat,
 * dan tidak berada di trash (`deletedAt === null`).
 */
export function isPubliclyVisible(
  record: PublishableRecord,
  now = new Date()
): boolean {
  if (record.deletedAt) {
    return false;
  }
  if (record.publishStatus === "publish") {
    return true;
  }
  if (
    record.publishStatus === "schedule" &&
    record.scheduledAt &&
    record.scheduledAt.getTime() <= now.getTime()
  ) {
    return true;
  }
  return false;
}

export function buildPublicVisibilityWhere(now = new Date()) {
  return {
    deletedAt: null,
    OR: [
      { publishStatus: "publish" as const },
      {
        publishStatus: "schedule" as const,
        scheduledAt: { lte: now },
      },
    ],
  };
}

export function parseStringArray(value: Prisma.JsonValue): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export interface ProjectFeatureItem {
  title: string;
  description: string;
}

export function parseProjectFeatures(
  value: Prisma.JsonValue
): ProjectFeatureItem[] {
  if (!Array.isArray(value)) return [];
  const items: ProjectFeatureItem[] = [];
  for (const raw of value) {
    if (typeof raw === "string" && raw.trim()) {
      items.push({ title: raw.trim(), description: "" });
    } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const obj = raw as Record<string, unknown>;
      if (typeof obj.title === "string" && obj.title.trim()) {
        items.push({
          title: obj.title.trim(),
          description:
            typeof obj.description === "string" ? obj.description.trim() : "",
        });
      }
    }
  }
  return items;
}

export async function getPublicHomeData(params: {
  status?: string;
  page?: number;
  pageSize?: number;
  articlesLimit?: number;
}) {
  const pageSize = params.pageSize ?? 6;
  const articlesLimit = params.articlesLimit ?? 3;
  const page = Math.max(1, params.page ?? 1);
  const validStatuses: ProjectLifecycleStatus[] = [
    "rilis",
    "progres",
    "update",
    "plan",
  ];
  const activeStatus = validStatuses.includes(
    params.status as ProjectLifecycleStatus
  )
    ? (params.status as ProjectLifecycleStatus)
    : undefined;

  if (!appEnv.DATABASE_URL) {
    return {
      databaseConnected: false,
      projects: [],
      totalProjects: 0,
      filteredTotal: 0,
      page,
      totalPages: 1,
      statusCounts: { semua: 0, rilis: 0, progres: 0, update: 0, plan: 0 },
      latestArticles: [],
      totalArticles: 0,
      heroImageUrl: "/images/brand/arya-hero.png" as string | null,
    };
  }

  try {
    const db = getDb();
    const visibility = buildPublicVisibilityWhere();

    const filteredWhere: Prisma.ProjectWhereInput = {
      ...visibility,
      ...(activeStatus ? { lifecycleStatus: activeStatus } : {}),
    };

    const [
      allStatusCounts,
      filteredTotal,
      projects,
      latestArticles,
      totalArticles,
      heroSetting,
    ] = await Promise.all([
      db.project.groupBy({
        by: ["lifecycleStatus"],
        where: visibility,
        _count: { _all: true },
      }),
      db.project.count({ where: filteredWhere }),
      db.project.findMany({
        where: filteredWhere,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          title: true,
          slug: true,
          repoLabel: true,
          summary: true,
          techStackJson: true,
          lifecycleStatus: true,
          version: true,
          demoUrl: true,
          githubUrl: true,
          thumbnailUrl: true,
          favoritesCount: true,
          publishedAt: true,
          createdAt: true,
        },
      }),
      db.article.findMany({
        where: visibility,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: articlesLimit,
        select: {
          id: true,
          title: true,
          slug: true,
          excerpt: true,
          thumbnailUrl: true,
          readingMinutes: true,
          publishedAt: true,
          createdAt: true,
          category: { select: { name: true, slug: true } },
          author: { select: { name: true } },
        },
      }),
      db.article.count({ where: visibility }),
      db.siteSetting.findUnique({ where: { key: "hero_image_url" } }),
    ]);

    const statusCounts = {
      semua: 0,
      rilis: 0,
      progres: 0,
      update: 0,
      plan: 0,
    };
    for (const row of allStatusCounts) {
      statusCounts[row.lifecycleStatus] = row._count._all;
      statusCounts.semua += row._count._all;
    }

    const heroImageUrl =
      heroSetting !== null
        ? heroSetting.value.trim() || null
        : "/images/brand/arya-hero.png";

    return {
      databaseConnected: true,
      projects,
      totalProjects: statusCounts.semua,
      filteredTotal,
      page,
      totalPages: Math.max(1, Math.ceil(filteredTotal / pageSize)),
      statusCounts,
      latestArticles,
      totalArticles,
      heroImageUrl,
    };
  } catch {
    return {
      databaseConnected: false,
      projects: [],
      totalProjects: 0,
      filteredTotal: 0,
      page,
      totalPages: 1,
      statusCounts: { semua: 0, rilis: 0, progres: 0, update: 0, plan: 0 },
      latestArticles: [],
      totalArticles: 0,
      heroImageUrl: "/images/brand/arya-hero.png" as string | null,
    };
  }
}

export async function getPublicProjectBySlug(slug: string) {
  if (!appEnv.DATABASE_URL) return null;

  try {
    const db = getDb();
    const visibility = buildPublicVisibilityWhere();

    const project = await db.project.findFirst({
      where: {
        slug,
        ...visibility,
      },
      include: {
        changelogs: {
          orderBy: { releasedAt: "desc" },
        },
        author: { select: { name: true, username: true } },
      },
    });

    if (!project) return null;

    const relatedProjects = await db.project.findMany({
      where: {
        ...visibility,
        id: { not: project.id },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 3,
      select: {
        id: true,
        title: true,
        slug: true,
        lifecycleStatus: true,
        version: true,
      },
    });

    return { project, relatedProjects };
  } catch {
    return null;
  }
}

export async function getPublicBlogData(params: {
  q?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}) {
  const pageSize = params.pageSize ?? 6;
  const page = Math.max(1, params.page ?? 1);
  const query = params.q?.trim() || "";
  const categorySlug = params.category?.trim() || "";

  if (!appEnv.DATABASE_URL) {
    return {
      databaseConnected: false,
      articles: [],
      categories: [],
      total: 0,
      page,
      totalPages: 1,
      query,
      categorySlug,
    };
  }

  try {
    const db = getDb();
    const visibility = buildPublicVisibilityWhere();

    const where: Prisma.ArticleWhereInput = {
      ...visibility,
      ...(categorySlug ? { category: { slug: categorySlug } } : {}),
      ...(query
        ? {
            AND: [
              {
                OR: [
                  { title: { contains: query, mode: "insensitive" } },
                  { excerpt: { contains: query, mode: "insensitive" } },
                ],
              },
            ],
          }
        : {}),
    };

    const [categories, total, articles] = await Promise.all([
      db.articleCategory.findMany({
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true, slug: true },
      }),
      db.article.count({ where }),
      db.article.findMany({
        where,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          title: true,
          slug: true,
          excerpt: true,
          tagsJson: true,
          thumbnailUrl: true,
          readingMinutes: true,
          publishedAt: true,
          createdAt: true,
          category: { select: { name: true, slug: true } },
          author: { select: { name: true } },
        },
      }),
    ]);

    return {
      databaseConnected: true,
      articles,
      categories,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      query,
      categorySlug,
    };
  } catch {
    return {
      databaseConnected: false,
      articles: [],
      categories: [],
      total: 0,
      page,
      totalPages: 1,
      query,
      categorySlug,
    };
  }
}

export async function getPublicArticleBySlug(slug: string) {
  if (!appEnv.DATABASE_URL) return null;

  try {
    const db = getDb();
    const visibility = buildPublicVisibilityWhere();

    const article = await db.article.findFirst({
      where: {
        slug,
        ...visibility,
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        author: { select: { name: true, username: true, bio: true, avatarUrl: true } },
      },
    });

    if (!article) return null;

    const relatedArticles = await db.article.findMany({
      where: {
        ...visibility,
        id: { not: article.id },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 3,
      select: {
        id: true,
        title: true,
        slug: true,
        readingMinutes: true,
        category: { select: { name: true } },
      },
    });

    return { article, relatedArticles };
  } catch {
    return null;
  }
}

export interface OrderedHomeSection {
  id: string;
  key: string;
  name: string;
  type: string;
  position: string;
  sortOrder: number;
  contentJson: unknown;
  customHtmlSanitized: string | null;
}

function getFallbackDefaultSections(): OrderedHomeSection[] {
  return SYSTEM_DEFAULT_SECTIONS.filter(
    (def) => !isLayoutChromeSection({ key: def.key, position: def.position })
  ).map((def) => ({
    id: def.key,
    key: def.key,
    name: def.name,
    type: "system_default",
    position: def.position ?? "main",
    sortOrder: def.sortOrder,
    contentJson: def.defaultContent,
    customHtmlSanitized: null,
  }));
}

export interface PublicNavbarConfig extends NavbarSectionConfig {
  isActive: boolean;
  activeSectionKeys: Record<string, boolean>;
}

export interface PublicFooterConfig extends FooterSectionConfig {
  isActive: boolean;
}

const DEFAULT_LAYOUT_CHROME: {
  navbar: PublicNavbarConfig;
  footer: PublicFooterConfig;
  contactSocialLinks: unknown;
} = {
  navbar: {
    isActive: true,
    ...DEFAULT_NAVBAR_CONFIG,
    activeSectionKeys: {},
  },
  footer: {
    isActive: true,
    ...DEFAULT_FOOTER_CONFIG,
  },
  contactSocialLinks: undefined,
};

async function fetchPublicLayoutChrome(): Promise<{
  navbar: PublicNavbarConfig;
  footer: PublicFooterConfig;
  contactSocialLinks: unknown;
}> {
  if (!appEnv.DATABASE_URL) {
    return DEFAULT_LAYOUT_CHROME;
  }

  try {
    const db = getDb();
    let page = await db.page.findUnique({
      where: { slug: "home" },
      select: {
        sections: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          select: {
            key: true,
            name: true,
            type: true,
            position: true,
            isActive: true,
            contentJson: true,
          },
        },
      },
    });

    if (!page) {
      await ensureHomePageWithDefaultSections();
      page = await db.page.findUnique({
        where: { slug: "home" },
        select: {
          sections: {
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
            select: {
              key: true,
              name: true,
              type: true,
              position: true,
              isActive: true,
              contentJson: true,
            },
          },
        },
      });
    }

    const allSections = page?.sections ?? [];
    const activeSectionKeys: Record<string, boolean> = {};
    for (const s of allSections) {
      activeSectionKeys[s.key] = s.isActive;
    }

    const customSections = allSections
      .filter(
        (s) =>
          !isLayoutChromeSection(s) && !isSystemDefaultSection(s)
      )
      .map((s) => ({
        key: s.key,
        name: s.name,
        isActive: s.isActive,
      }));

    const navSec = allSections.find((s) => s.key === "sys_navbar");
    const footSec = allSections.find((s) => s.key === "sys_footer");
    const contactSec = allSections.find((s) => s.key === "sys_contact");

    const navObj =
      navSec?.contentJson &&
      typeof navSec.contentJson === "object" &&
      !Array.isArray(navSec.contentJson)
        ? (navSec.contentJson as Record<string, unknown>)
        : {};
    const parsedNav = parseNavbarSectionConfig(navObj, customSections);

    const footObj =
      footSec?.contentJson &&
      typeof footSec.contentJson === "object" &&
      !Array.isArray(footSec.contentJson)
        ? (footSec.contentJson as Record<string, unknown>)
        : {};

    const contactObj =
      contactSec?.contentJson &&
      typeof contactSec.contentJson === "object" &&
      !Array.isArray(contactSec.contentJson)
        ? (contactSec.contentJson as Record<string, unknown>)
        : {};

    return {
      navbar: {
        isActive: navSec ? navSec.isActive : true,
        ...parsedNav,
        activeSectionKeys,
      },
      footer: {
        isActive: footSec ? footSec.isActive : true,
        ...parseFooterSectionConfig(footObj),
      },
      contactSocialLinks: contactObj.socialLinks,
    };
  } catch {
    return DEFAULT_LAYOUT_CHROME;
  }
}

const getCachedPublicLayoutChrome = createPublicCachedFn(
  fetchPublicLayoutChrome,
  ["public-layout-chrome"],
  30
);

export const getPublicLayoutChrome = cache(getCachedPublicLayoutChrome);

async function fetchOrderedHomeSections(): Promise<OrderedHomeSection[]> {
  if (!appEnv.DATABASE_URL) {
    return getFallbackDefaultSections();
  }

  try {
    const db = getDb();
    let page = await db.page.findUnique({
      where: { slug: "home" },
      select: {
        isActive: true,
        sections: {
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          select: {
            id: true,
            key: true,
            name: true,
            type: true,
            position: true,
            sortOrder: true,
            contentJson: true,
            customHtmlSanitized: true,
          },
        },
      },
    });

    if (!page) {
      await ensureHomePageWithDefaultSections();
      page = await db.page.findUnique({
        where: { slug: "home" },
        select: {
          isActive: true,
          sections: {
            where: { isActive: true },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
            select: {
              id: true,
              key: true,
              name: true,
              type: true,
              position: true,
              sortOrder: true,
              contentJson: true,
              customHtmlSanitized: true,
            },
          },
        },
      });
    }

    if (!page || !page.isActive) {
      return [];
    }

    return page.sections.filter((sec) => !isLayoutChromeSection(sec));
  } catch {
    return getFallbackDefaultSections();
  }
}

const getCachedOrderedHomeSections = createPublicCachedFn(
  fetchOrderedHomeSections,
  ["public-ordered-home-sections"],
  30
);

export const getOrderedHomeSections = cache(getCachedOrderedHomeSections);

async function fetchPublicSiteSettings(): Promise<Record<string, string>> {
  if (!appEnv.DATABASE_URL) {
    return {};
  }

  try {
    const db = getDb();
    const rows = await db.siteSetting.findMany();
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  } catch {
    return {};
  }
}

const getCachedPublicSiteSettings = createPublicCachedFn(
  fetchPublicSiteSettings,
  ["public-site-settings"],
  30
);

export const getPublicSiteSettings = cache(getCachedPublicSiteSettings);
