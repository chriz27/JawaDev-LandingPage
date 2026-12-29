import {
  ArticlesSectionView,
  parseArticlesSectionConfig,
} from "@/components/public/ArticlesSectionView";
import {
  ContactSectionView,
  buildContactCardsFromSettings,
  parseContactSectionConfig,
} from "@/components/public/ContactSectionView";
import {
  ContentGridSectionView,
  parseContentGridConfig,
} from "@/components/public/ContentGridSectionView";
import {
  CtaBannerSectionView,
  parseCtaBannerConfig,
} from "@/components/public/CtaBannerSectionView";
import { DynamicSectionRenderer } from "@/components/public/DynamicSectionRenderer";
import {
  HeroCoverSection,
  parseHeroCoverConfig,
} from "@/components/public/HeroCoverSection";
import { PageViewTracker } from "@/components/public/PageViewTracker";
import {
  PartnersSectionView,
  parsePartnersSectionConfig,
} from "@/components/public/PartnersSectionView";
import {
  ProjectsSectionView,
  parseProjectsSectionConfig,
} from "@/components/public/ProjectsSectionView";
import {
  SectionBackgroundWrapper,
  parseSectionBackground,
} from "@/components/public/SectionBackgroundWrapper";
import {
  TechSectionView,
  parseTechSectionConfig,
} from "@/components/public/TechSectionView";
import {
  getOrderedHomeSections,
  getPublicHomeData,
  getPublicSiteSettings,
  parseStringArray,
  type OrderedHomeSection,
} from "@/lib/public/queries";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{ status?: string; page?: string }>;
}

function getSectionContent(section: OrderedHomeSection): Record<string, unknown> {
  if (
    section.contentJson &&
    typeof section.contentJson === "object" &&
    !Array.isArray(section.contentJson)
  ) {
    return section.contentJson as Record<string, unknown>;
  }
  return {};
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const activeStatus = params.status ?? "";
  const currentPage = Math.max(1, Number(params.page) || 1);

  const [orderedSections, settings] = await Promise.all([
    getOrderedHomeSections(),
    getPublicSiteSettings(),
  ]);

  const projectsSec = orderedSections.find((s) => s.key === "sys_projects");
  const projectsPageSize = projectsSec
    ? parseProjectsSectionConfig(getSectionContent(projectsSec)).maxItems
    : 6;

  const articlesSec = orderedSections.find((s) => s.key === "sys_articles");
  const articlesLimit = articlesSec
    ? parseArticlesSectionConfig(getSectionContent(articlesSec)).maxItems
    : 3;

  const data = await getPublicHomeData({
    status: activeStatus || undefined,
    page: currentPage,
    pageSize: projectsPageSize,
    articlesLimit,
  });

  const siteName = settings.site_name?.trim() || "JawaDev";

  return (
    <div className="pb-6">
      <PageViewTracker path="/" targetType="page" />

      {orderedSections.map((sec, idx) => {
        const isFirst = idx === 0;
        const secContent = getSectionContent(sec);
        const secBg = parseSectionBackground(secContent);
        const hasCustomBg =
          secBg.bgType === "color" ||
          (secBg.bgType === "image" && Boolean(secBg.bgImageUrl));
        const containerSpacing = hasCustomBg
          ? "py-12 sm:py-16"
          : isFirst
            ? "pt-10 pb-4 sm:pt-16 sm:pb-6"
            : "pt-14 pb-4 sm:pt-16 sm:pb-6";

        if (sec.key === "sys_hero") {
          const heroConfig = parseHeroCoverConfig(
            secContent,
            data.heroImageUrl
          );

          return (
            <SectionBackgroundWrapper key={sec.id} background={secBg}>
              <div
                className={`mx-auto max-w-7xl px-4 sm:px-6 ${containerSpacing}`}
              >
                <HeroCoverSection
                  config={heroConfig}
                  siteName={siteName}
                  totalProjects={data.totalProjects}
                  totalArticles={data.totalArticles}
                />
              </div>
            </SectionBackgroundWrapper>
          );
        }

        if (sec.key === "sys_projects") {
          const projectsConfig = parseProjectsSectionConfig(secContent);
          const projectItems = data.projects.map((project) => ({
            id: project.id,
            title: project.title,
            slug: project.slug,
            repoLabel: project.repoLabel,
            summary: project.summary,
            techStack: parseStringArray(project.techStackJson),
            lifecycleStatus: project.lifecycleStatus,
            version: project.version,
            githubUrl: project.githubUrl,
            thumbnailUrl: project.thumbnailUrl,
            favoritesCount: project.favoritesCount,
            dateLabel: new Date(
              project.publishedAt ?? project.createdAt
            ).toLocaleDateString("id-ID", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            }),
          }));

          return (
            <SectionBackgroundWrapper key={sec.id} background={secBg}>
              <div
                className={`mx-auto max-w-7xl px-4 sm:px-6 ${containerSpacing}`}
              >
                <ProjectsSectionView
                  config={projectsConfig}
                  projects={projectItems}
                  statusCounts={data.statusCounts}
                  activeStatus={activeStatus}
                  page={data.page}
                  totalPages={data.totalPages}
                  filteredTotal={data.filteredTotal}
                  databaseConnected={data.databaseConnected}
                />
              </div>
            </SectionBackgroundWrapper>
          );
        }

        if (sec.key === "sys_articles") {
          const articlesConfig = parseArticlesSectionConfig(secContent);
          const articleItems = data.latestArticles.map((article) => ({
            id: article.id,
            title: article.title,
            slug: article.slug,
            excerpt: article.excerpt,
            thumbnailUrl: article.thumbnailUrl,
            readingMinutes: article.readingMinutes,
            categoryName: article.category.name,
            authorName: article.author.name,
            dateLabel: new Date(
              article.publishedAt ?? article.createdAt
            ).toLocaleDateString("id-ID", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            }),
          }));

          return (
            <SectionBackgroundWrapper key={sec.id} background={secBg}>
              <div
                className={`mx-auto max-w-7xl px-4 sm:px-6 ${containerSpacing}`}
              >
                <ArticlesSectionView
                  config={articlesConfig}
                  articles={articleItems}
                />
              </div>
            </SectionBackgroundWrapper>
          );
        }

        if (sec.key === "sys_tech") {
          const techConfig = parseTechSectionConfig(secContent);

          return (
            <SectionBackgroundWrapper key={sec.id} background={secBg}>
              <div
                className={`mx-auto max-w-7xl px-4 sm:px-6 ${containerSpacing}`}
              >
                <TechSectionView config={techConfig} />
              </div>
            </SectionBackgroundWrapper>
          );
        }

        if (sec.key === "sys_partners") {
          const partnersConfig = parsePartnersSectionConfig(secContent);

          return (
            <SectionBackgroundWrapper key={sec.id} background={secBg}>
              <div
                className={`mx-auto max-w-7xl px-4 sm:px-6 ${containerSpacing}`}
              >
                <PartnersSectionView config={partnersConfig} />
              </div>
            </SectionBackgroundWrapper>
          );
        }

        if (sec.key === "sys_cta_banner") {
          const ctaConfig = parseCtaBannerConfig(secContent);

          return (
            <CtaBannerSectionView
              key={sec.id}
              config={ctaConfig}
              isFirst={isFirst}
            />
          );
        }

        if (sec.key === "sys_contact") {
          const contactConfig = parseContactSectionConfig(secContent);
          const resolvedCards = buildContactCardsFromSettings(
            settings,
            contactConfig.socialLinks
          );

          if (resolvedCards.length === 0) return null;

          return (
            <SectionBackgroundWrapper key={sec.id} background={secBg}>
              <ContactSectionView
                config={contactConfig}
                cards={resolvedCards}
              />
            </SectionBackgroundWrapper>
          );
        }

        // Section tambahan: banner_cta (full lebar layar, seragam dengan Banner CTA sistem)
        if (sec.type === "banner_cta") {
          const bannerConfig = parseCtaBannerConfig(secContent);
          return (
            <div key={sec.id} id={sec.key} className="scroll-mt-24">
              <CtaBannerSectionView config={bannerConfig} isFirst={isFirst} />
            </div>
          );
        }

        // Section tambahan: content_grid (dengan kustomisasi kartu, ikon, badge & warna)
        if (sec.type === "content_grid") {
          const gridConfig = parseContentGridConfig(secContent, sec.name);
          return (
            <SectionBackgroundWrapper key={sec.id} background={secBg}>
              <div
                id={sec.key}
                className={`mx-auto max-w-7xl scroll-mt-24 px-4 sm:px-6 ${containerSpacing}`}
              >
                <ContentGridSectionView config={gridConfig} />
              </div>
            </SectionBackgroundWrapper>
          );
        }

        // Section tambahan lainnya (custom_html)
        return (
          <SectionBackgroundWrapper key={sec.id} background={secBg}>
            <div
              id={sec.key}
              className={`mx-auto max-w-7xl scroll-mt-24 px-4 sm:px-6 ${containerSpacing}`}
            >
              <DynamicSectionRenderer sections={[sec]} embedded />
            </div>
          </SectionBackgroundWrapper>
        );
      })}
    </div>
  );
}
