import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export interface ArticlesSectionConfig {
  title: string;
  subtitle: string;
  maxItems: number;
  columnsDesktop: 2 | 3;
  showViewAllButton: boolean;
  viewAllLabel: string;
  viewAllUrl: string;
}

export interface ArticleCardItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  thumbnailUrl: string | null;
  readingMinutes: number;
  categoryName: string;
  authorName: string;
  dateLabel: string;
}

export const DEFAULT_ARTICLES_TITLE = "Blog & Artikel Teknologi";
export const DEFAULT_ARTICLES_SUBTITLE =
  "Catatan belajar, bedah kode open-source, dan panduan praktis membangun aplikasi web.";

export function parseArticlesSectionConfig(
  contentJson: Record<string, unknown>
): ArticlesSectionConfig {
  const rawMax = Number(contentJson.maxItems);
  const maxItems =
    Number.isFinite(rawMax) && rawMax >= 1 && rawMax <= 9
      ? Math.floor(rawMax)
      : 3;
  const columnsDesktop = Number(contentJson.columnsDesktop) === 2 ? 2 : 3;

  return {
    title:
      typeof contentJson.title === "string" && contentJson.title.trim()
        ? contentJson.title.trim()
        : DEFAULT_ARTICLES_TITLE,
    subtitle:
      typeof contentJson.subtitle === "string"
        ? contentJson.subtitle.trim()
        : DEFAULT_ARTICLES_SUBTITLE,
    maxItems,
    columnsDesktop,
    showViewAllButton: contentJson.showViewAllButton !== false,
    viewAllLabel:
      typeof contentJson.viewAllLabel === "string" &&
      contentJson.viewAllLabel.trim()
        ? contentJson.viewAllLabel.trim()
        : "Lihat Semua Artikel →",
    viewAllUrl:
      typeof contentJson.viewAllUrl === "string" &&
      contentJson.viewAllUrl.trim()
        ? contentJson.viewAllUrl.trim()
        : "/blog",
  };
}

interface ArticlesSectionViewProps {
  config: ArticlesSectionConfig;
  articles: ArticleCardItem[];
  previewMode?: boolean;
  forceMobileLayout?: boolean;
}

export function ArticlesSectionView({
  config,
  articles,
  previewMode = false,
  forceMobileLayout = false,
}: ArticlesSectionViewProps) {
  const visibleArticles = previewMode
    ? articles.slice(0, config.maxItems)
    : articles;

  const gridClass = forceMobileLayout
    ? "grid grid-cols-1 gap-5"
    : config.columnsDesktop === 2
      ? "grid grid-cols-1 gap-6 md:grid-cols-2"
      : "grid grid-cols-1 gap-6 md:grid-cols-3";

  return (
    <section
      id={previewMode ? undefined : "artikel"}
      className="relative scroll-mt-24 space-y-6"
    >
      {!previewMode ? (
        <span
          id="blog"
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-0 h-0 w-0"
        />
      ) : null}
      <div className="space-y-1">
        <h2
          className={
            forceMobileLayout
              ? "font-heading text-2xl font-bold text-primary"
              : "font-heading text-2xl font-bold text-primary sm:text-3xl"
          }
        >
          {config.title}
        </h2>
        {config.subtitle ? (
          <p className="text-sm text-on-surface-variant">{config.subtitle}</p>
        ) : null}
      </div>

      {visibleArticles.length === 0 ? (
        <Card className="py-10 text-center">
          <p className="text-sm text-on-surface-variant">
            Belum ada artikel terpublikasi saat ini.
          </p>
        </Card>
      ) : (
        <div className={gridClass}>
          {visibleArticles.map((article) => (
            <Card
              key={article.id}
              className="flex flex-col justify-between p-5 hover:border-secondary/60"
            >
              <div className="space-y-3">
                {article.thumbnailUrl ? (
                  previewMode ? (
                    <div className="relative block aspect-[16/10] w-full overflow-hidden rounded-[12px]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={article.thumbnailUrl}
                        alt={`Sampul ${article.title}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <Link
                      href={`/blog/${article.slug}`}
                      className="relative block aspect-[16/10] w-full overflow-hidden rounded-[12px]"
                    >
                      <Image
                        src={article.thumbnailUrl}
                        alt={`Sampul ${article.title}`}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover transition-transform duration-200 hover:scale-[1.02]"
                      />
                    </Link>
                  )
                ) : null}

                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-primary-container px-2.5 py-0.5 font-semibold text-on-primary-container">
                    {article.categoryName}
                  </span>
                  <span className="font-code text-on-surface-variant">
                    {article.readingMinutes} menit baca
                  </span>
                </div>

                {previewMode ? (
                  <span className="block font-heading text-lg font-bold leading-snug text-primary">
                    {article.title}
                  </span>
                ) : (
                  <Link
                    href={`/blog/${article.slug}`}
                    className="block font-heading text-lg font-bold leading-snug text-primary transition-colors hover:text-secondary"
                  >
                    {article.title}
                  </Link>
                )}

                <p className="line-clamp-3 text-sm text-on-surface-variant">
                  {article.excerpt}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-outline-variant/60 pt-3 text-xs">
                <span className="text-on-surface-variant">
                  {article.authorName} · {article.dateLabel}
                </span>
                {previewMode ? (
                  <span className="font-semibold text-secondary">Baca →</span>
                ) : (
                  <Link
                    href={`/blog/${article.slug}`}
                    className="font-semibold text-secondary hover:underline"
                  >
                    Baca →
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {config.showViewAllButton ? (
        <div className="flex justify-center pt-2">
          {previewMode ? (
            <span className="inline-flex items-center justify-center rounded-[12px] border border-outline-variant bg-surface-card px-5 py-2.5 text-sm font-semibold text-on-surface">
              {config.viewAllLabel}
            </span>
          ) : (
            <Button href={config.viewAllUrl} variant="outline">
              {config.viewAllLabel}
            </Button>
          )}
        </div>
      ) : null}
    </section>
  );
}
