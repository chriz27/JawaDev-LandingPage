import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { ArticleBody } from "@/components/public/ArticleBody";
import { FavoriteButton } from "@/components/public/FavoriteButton";
import { PageViewTracker } from "@/components/public/PageViewTracker";
import { ShareButton } from "@/components/public/ShareButton";
import { renderSafeMarkdown } from "@/lib/content/markdown";
import { getPublicArticleBySlug, parseStringArray } from "@/lib/public/queries";

export const dynamic = "force-dynamic";

interface ArticleReadPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ArticleReadPageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublicArticleBySlug(slug);
  if (!result) return { title: "Artikel Tidak Ditemukan" };
  return {
    title: result.article.title,
    description: result.article.excerpt,
    alternates: { canonical: `/blog/${result.article.slug}` },
    openGraph: {
      title: result.article.title,
      description: result.article.excerpt,
      url: `/blog/${result.article.slug}`,
      type: "article",
      publishedTime: (
        result.article.publishedAt ?? result.article.createdAt
      ).toISOString(),
      authors: [result.article.author.name],
    },
  };
}

export default async function ArticleReadPage({
  params,
}: ArticleReadPageProps) {
  const { slug } = await params;
  const result = await getPublicArticleBySlug(slug);

  if (!result) {
    notFound();
  }

  const { article, relatedArticles } = result;
  const { html, toc } = renderSafeMarkdown(article.contentRaw);
  const tags = parseStringArray(article.tagsJson);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <PageViewTracker
        path={`/blog/${article.slug}`}
        targetType="article"
        targetId={article.id}
      />
      <div className="mb-6 flex items-center gap-3 text-xs text-on-surface-variant">
        <Link
          href="/blog"
          className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-semibold text-on-surface hover:border-secondary hover:text-secondary"
        >
          ← Kembali ke Daftar Artikel
        </Link>
        <span className="hidden sm:inline">
          Artikel / {article.category.name}
        </span>
      </div>

      {/* Article Header */}
      <header className="max-w-4xl space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Link
            href={`/blog?category=${article.category.slug}`}
            className="rounded-full bg-primary-container px-3 py-1 font-semibold text-on-primary-container"
          >
            {article.category.name}
          </Link>
          <span className="font-code text-on-surface-variant">
            {article.readingMinutes} menit baca ·{" "}
            {new Date(
              article.publishedAt ?? article.createdAt
            ).toLocaleDateString("id-ID", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </span>
        </div>

        <h1 className="font-heading text-3xl font-bold leading-tight text-primary sm:text-4xl">
          {article.title}
        </h1>

        <p className="text-base leading-relaxed text-on-surface-variant sm:text-lg">
          {article.excerpt}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-4 border-y border-outline-variant/60 py-4">
          <div className="flex items-center gap-3">
            <UserAvatar
              src={article.author.avatarUrl}
              alt={`Foto ${article.author.name}`}
              size="md"
              className="h-10 w-10"
            />
            <div>
              <p className="text-sm font-semibold text-on-surface">
                {article.author.name} · JawaDev
              </p>
              <p className="text-xs text-on-surface-variant">
                {article.author.bio || "Open-Source Web Builder"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <FavoriteButton
              targetType="article"
              targetId={article.id}
              initialCount={article.favoritesCount}
            />
            <ShareButton title={article.title} path={`/blog/${article.slug}`} />
          </div>
        </div>
      </header>

      {/* Body + TOC Sidebar */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <article className="lg:col-span-8">
          <Card className="p-6 sm:p-8">
            {article.thumbnailUrl ? (
              <figure className="mb-6 overflow-hidden rounded-[16px] border border-outline-variant/70 bg-surface-low">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={article.thumbnailUrl}
                  alt={`Sampul ${article.title}`}
                  className="max-h-[460px] w-full object-cover"
                />
              </figure>
            ) : null}

            <ArticleBody html={html} />

            {tags.length > 0 ? (
              <div className="mt-8 flex flex-wrap gap-2 border-t border-outline-variant/60 pt-5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-outline-variant bg-surface-low px-3 py-1 font-code text-xs text-on-surface-variant"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            ) : null}
          </Card>
        </article>

        <aside className="space-y-6 lg:col-span-4">
          {toc.length > 0 ? (
            <Card className="lg:sticky lg:top-24">
              <h2 className="font-heading text-base font-bold text-primary">
                Daftar Isi
              </h2>
              <nav aria-label="Daftar isi artikel" className="mt-3">
                <ul className="space-y-2 text-xs">
                  {toc.map((item) => (
                    <li
                      key={item.id}
                      className={item.level === 3 ? "pl-3" : ""}
                    >
                      <a
                        href={`#${item.id}`}
                        className="block leading-snug text-on-surface-variant transition-colors hover:text-secondary"
                      >
                        {item.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </Card>
          ) : null}

          {relatedArticles.length > 0 ? (
            <Card className="space-y-3">
              <h2 className="font-heading text-base font-bold text-primary">
                Artikel Lainnya
              </h2>
              <ul className="space-y-3">
                {relatedArticles.map((rel) => (
                  <li
                    key={rel.id}
                    className="border-b border-outline-variant/50 pb-3 last:border-b-0 last:pb-0"
                  >
                    <p className="font-code text-[11px] text-secondary">
                      {rel.category.name} · {rel.readingMinutes} menit
                    </p>
                    <Link
                      href={`/blog/${rel.slug}`}
                      className="mt-0.5 block text-sm font-semibold text-on-surface transition-colors hover:text-secondary"
                    >
                      {rel.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
