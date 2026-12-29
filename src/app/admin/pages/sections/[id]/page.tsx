import { notFound } from "next/navigation";
import { AdminPanelShell } from "@/components/admin/AdminPanelShell";
import { SectionEditor } from "@/components/admin/SectionEditor";
import type { ArticleCardItem } from "@/components/public/ArticlesSectionView";
import {
  mergeSocialLinks,
  type SocialLinksMap,
} from "@/components/public/ContactSectionView";
import type {
  ProjectCardItem,
  ProjectStatusCounts,
} from "@/components/public/ProjectsSectionView";
import type { CustomNavbarSectionMeta } from "@/components/public/PublicNavbarView";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { requireAdmin } from "@/lib/auth/session";
import {
  isLayoutChromeSection,
  isSystemDefaultSection,
} from "@/lib/cms/sections";
import { getDb } from "@/lib/db";
import {
  buildPublicVisibilityWhere,
  parseStringArray,
} from "@/lib/public/queries";

export const dynamic = "force-dynamic";

interface EditSectionPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditSectionPage({ params }: EditSectionPageProps) {
  const admin = await requireAdmin(PERMISSIONS.PAGES_MANAGE);
  const { id } = await params;

  const db = getDb();
  const section = await db.pageSection.findUnique({ where: { id } });
  if (!section) notFound();

  if (
    section.type === "custom_html" &&
    !hasPermission(admin.permissions, PERMISSIONS.PAGES_CUSTOM_HTML)
  ) {
    notFound();
  }

  const contentJson =
    section.contentJson &&
    typeof section.contentJson === "object" &&
    !Array.isArray(section.contentJson)
      ? (section.contentJson as Record<string, unknown>)
      : {};

  let heroContext:
    | {
        siteName: string;
        totalProjects: number;
        totalArticles: number;
        fallbackImageUrl: string | null;
      }
    | undefined;

  let projectsContext:
    | {
        projects: ProjectCardItem[];
        statusCounts: ProjectStatusCounts;
      }
    | undefined;

  let articlesContext:
    | {
        articles: ArticleCardItem[];
      }
    | undefined;

  let contactContext:
    | {
        initialSocialLinks: SocialLinksMap;
      }
    | undefined;

  let chromeContext:
    | {
        siteName: string;
        logoUrl: string;
        githubUrl: string;
        activeSectionKeys: Record<string, boolean>;
        customSections: CustomNavbarSectionMeta[];
      }
    | undefined;

  if (section.key === "sys_hero") {
    const visibility = buildPublicVisibilityWhere();
    const [siteNameSetting, heroImgSetting, totalProjects, totalArticles] =
      await Promise.all([
        db.siteSetting.findUnique({ where: { key: "site_name" } }),
        db.siteSetting.findUnique({ where: { key: "hero_image_url" } }),
        db.project.count({ where: visibility }),
        db.article.count({ where: visibility }),
      ]);

    heroContext = {
      siteName: siteNameSetting?.value?.trim() || "JawaDev",
      totalProjects,
      totalArticles,
      fallbackImageUrl:
        heroImgSetting !== null
          ? heroImgSetting.value.trim() || null
          : "/images/brand/arya-hero.png",
    };
  } else if (section.key === "sys_projects") {
    const visibility = buildPublicVisibilityWhere();
    const [allStatusCounts, rows] = await Promise.all([
      db.project.groupBy({
        by: ["lifecycleStatus"],
        where: visibility,
        _count: { _all: true },
      }),
      db.project.findMany({
        where: visibility,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: 12,
        select: {
          id: true,
          title: true,
          slug: true,
          repoLabel: true,
          summary: true,
          techStackJson: true,
          lifecycleStatus: true,
          version: true,
          githubUrl: true,
          thumbnailUrl: true,
          favoritesCount: true,
          publishedAt: true,
          createdAt: true,
        },
      }),
    ]);

    const statusCounts: ProjectStatusCounts = {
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

    projectsContext = {
      statusCounts,
      projects: rows.map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        repoLabel: p.repoLabel,
        summary: p.summary,
        techStack: parseStringArray(p.techStackJson),
        lifecycleStatus: p.lifecycleStatus,
        version: p.version,
        githubUrl: p.githubUrl,
        thumbnailUrl: p.thumbnailUrl,
        favoritesCount: p.favoritesCount,
        dateLabel: new Date(p.publishedAt ?? p.createdAt).toLocaleDateString(
          "id-ID",
          {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }
        ),
      })),
    };
  } else if (section.key === "sys_articles") {
    const visibility = buildPublicVisibilityWhere();
    const rows = await db.article.findMany({
      where: visibility,
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 9,
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        thumbnailUrl: true,
        readingMinutes: true,
        publishedAt: true,
        createdAt: true,
        category: { select: { name: true } },
        author: { select: { name: true } },
      },
    });

    articlesContext = {
      articles: rows.map((a) => ({
        id: a.id,
        title: a.title,
        slug: a.slug,
        excerpt: a.excerpt,
        thumbnailUrl: a.thumbnailUrl,
        readingMinutes: a.readingMinutes,
        categoryName: a.category.name,
        authorName: a.author.name,
        dateLabel: new Date(a.publishedAt ?? a.createdAt).toLocaleDateString(
          "id-ID",
          {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }
        ),
      })),
    };
  } else if (section.key === "sys_contact") {
    const settingRows = await db.siteSetting.findMany();
    const settingsMap = Object.fromEntries(
      settingRows.map((r) => [r.key, r.value])
    );
    contactContext = {
      initialSocialLinks: mergeSocialLinks(settingsMap, contentJson.socialLinks),
    };
  } else if (section.key === "sys_navbar" || section.key === "sys_footer") {
    const [settingRows, siblingSections] = await Promise.all([
      db.siteSetting.findMany({
        where: { key: { in: ["site_name", "logo_url", "social_github"] } },
      }),
      db.pageSection.findMany({
        where: { pageId: section.pageId },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          key: true,
          name: true,
          type: true,
          position: true,
          isActive: true,
          contentJson: true,
        },
      }),
    ]);
    const map = new Map(settingRows.map((r) => [r.key, r.value]));
    const activeSectionKeys: Record<string, boolean> = {};
    for (const s of siblingSections) {
      activeSectionKeys[s.key] = s.isActive;
    }
    const customSections: CustomNavbarSectionMeta[] = siblingSections
      .filter((s) => !isLayoutChromeSection(s) && !isSystemDefaultSection(s))
      .map((s) => ({ key: s.key, name: s.name, isActive: s.isActive }));

    const contactSec = siblingSections.find((s) => s.key === "sys_contact");
    const contactContent =
      contactSec?.contentJson &&
      typeof contactSec.contentJson === "object" &&
      !Array.isArray(contactSec.contentJson)
        ? (contactSec.contentJson as Record<string, unknown>)
        : {};
    const mergedSocial = mergeSocialLinks(
      Object.fromEntries(settingRows.map((r) => [r.key, r.value])),
      contactContent.socialLinks
    );

    chromeContext = {
      siteName: map.get("site_name")?.trim() || "JawaDev",
      logoUrl: map.get("logo_url")?.trim() || "/images/brand/jawadev-logo.png",
      githubUrl: mergedSocial.social_github,
      activeSectionKeys,
      customSections,
    };
  }

  return (
    <AdminPanelShell
      admin={admin}
      activeNav="pages"
      title={`Edit Section: ${section.name}`}
      badge={section.type}
    >
      <SectionEditor
        section={{
          id: section.id,
          key: section.key,
          name: section.name,
          type: section.type,
          position: section.position,
          isActive: section.isActive,
          contentJson,
          customHtmlSanitized: section.customHtmlSanitized,
        }}
        heroContext={heroContext}
        projectsContext={projectsContext}
        articlesContext={articlesContext}
        contactContext={contactContext}
        chromeContext={chromeContext}
      />
    </AdminPanelShell>
  );
}
