import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageViewTracker } from "@/components/public/PageViewTracker";
import { getPublicBlogData, parseStringArray } from "@/lib/public/queries";

export const metadata: Metadata = {
  title: "Blog & Catatan Teknis",
  description:
    "Kumpulan panduan pemula, bedah kode proyek open-source, tips deploy Vercel, dan desain UI dari JawaDev.",
  alternates: { canonical: "/blog" },
};

export const dynamic = "force-dynamic";

interface BlogPageProps {
  searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}

export default async function BlogPage({ searchParams }: BlogPageProps) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);

  const data = await getPublicBlogData({
    q: params.q,
    category: params.category,
    page,
    pageSize: 6,
  });

  function buildBlogUrl(overrides: {
    q?: string;
    category?: string;
    page?: number;
  }) {
    const sp = new URLSearchParams();
    const qVal = overrides.q !== undefined ? overrides.q : data.query;
    const catVal =
      overrides.category !== undefined ? overrides.category : data.categorySlug;
    if (qVal) sp.set("q", qVal);
    if (catVal) sp.set("category", catVal);
    if (overrides.page && overrides.page > 1) {
      sp.set("page", String(overrides.page));
    }
    const qs = sp.toString();
    return qs ? `/blog?${qs}` : "/blog";
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <PageViewTracker path="/blog" targetType="page" />
      <div className="mb-6 flex items-center justify-between text-xs text-on-surface-variant">
        <Link
          href="/"
          className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-semibold text-on-surface hover:border-secondary hover:text-secondary"
        >
          ← Kembali ke Beranda
        </Link>
        <span>Menampilkan {data.total} artikel</span>
      </div>

      {/* Header + Search */}
      <section className="space-y-6 border-b border-outline-variant/60 pb-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="space-y-2">
            <h1 className="font-heading text-3xl font-bold text-primary sm:text-4xl">
              Blog &amp; Catatan Teknis
            </h1>
            <p className="max-w-xl text-sm text-on-surface-variant sm:text-base">
              Kumpulan panduan ramah pemula, bedah kode proyek open-source, dan
              catatan desain dari dapur JawaDev.
            </p>
          </div>

          <form
            action="/blog"
            method="GET"
            className="flex w-full max-w-md items-center gap-2"
          >
            {data.categorySlug ? (
              <input type="hidden" name="category" value={data.categorySlug} />
            ) : null}
            <label htmlFor="blog-search" className="sr-only">
              Cari artikel
            </label>
            <input
              id="blog-search"
              name="q"
              type="search"
              defaultValue={data.query}
              placeholder="Cari judul, topik, atau teknologi..."
              className="w-full rounded-[12px] border border-outline-variant bg-surface-card px-4 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-[12px] bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90"
            >
              Cari
            </button>
          </form>
        </div>

        {/* Category filter chips */}
        <div className="flex flex-wrap gap-2">
          <Link
            href={buildBlogUrl({ category: "", page: 1 })}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              !data.categorySlug
                ? "bg-primary text-on-primary"
                : "border border-outline-variant bg-surface-card text-on-surface-variant hover:border-secondary hover:text-secondary"
            }`}
          >
            Semua
          </Link>
          {data.categories.map((cat) => {
            const active = data.categorySlug === cat.slug;
            return (
              <Link
                key={cat.id}
                href={buildBlogUrl({ category: cat.slug, page: 1 })}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-primary text-on-primary"
                    : "border border-outline-variant bg-surface-card text-on-surface-variant hover:border-secondary hover:text-secondary"
                }`}
              >
                {cat.name}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Articles grid or Empty State */}
      <section className="mt-8">
        {data.articles.length === 0 ? (
          <Card className="py-14 text-center">
            <h2 className="font-heading text-xl font-bold text-primary">
              Artikel tidak ditemukan
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-on-surface-variant">
              {data.query || data.categorySlug
                ? "Tidak ada artikel yang cocok dengan kata kunci atau kategori yang dipilih."
                : "Belum ada artikel terpublikasi saat ini."}
            </p>
            {data.query || data.categorySlug ? (
              <div className="mt-5">
                <Button href="/blog" variant="secondary">
                  Tampilkan Semua Artikel
                </Button>
              </div>
            ) : null}
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {data.articles.map((article) => {
                const tags = parseStringArray(article.tagsJson);
                return (
                  <Card
                    key={article.id}
                    className="flex flex-col justify-between p-5 hover:border-secondary/60"
                  >
                    <div className="space-y-3">
                      {article.thumbnailUrl ? (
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
                      ) : null}

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="rounded-full bg-primary-container px-2.5 py-0.5 font-semibold text-on-primary-container">
                          {article.category.name}
                        </span>
                        <span className="font-code text-on-surface-variant">
                          {article.readingMinutes} menit ·{" "}
                          {new Date(
                            article.publishedAt ?? article.createdAt
                          ).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      </div>

                      <Link
                        href={`/blog/${article.slug}`}
                        className="block font-heading text-lg font-bold leading-snug text-primary transition-colors hover:text-secondary"
                      >
                        {article.title}
                      </Link>

                      <p className="line-clamp-3 text-sm leading-relaxed text-on-surface-variant">
                        {article.excerpt}
                      </p>

                      {tags.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-[8px] border border-outline-variant/60 bg-surface-low px-2 py-0.5 font-code text-[11px] text-on-surface-variant"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-5 border-t border-outline-variant/60 pt-3">
                      <Link
                        href={`/blog/${article.slug}`}
                        className="inline-flex w-full items-center justify-between rounded-[12px] bg-primary-container/60 px-3.5 py-2 text-xs font-semibold text-on-primary-container transition-colors hover:bg-secondary hover:text-on-secondary"
                      >
                        <span>Baca Artikel</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>

            {data.totalPages > 1 ? (
              <div className="mt-8 flex items-center justify-between text-xs text-on-surface-variant">
                <span>
                  Halaman {data.page} dari {data.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  {data.page > 1 ? (
                    <Link
                      href={buildBlogUrl({ page: data.page - 1 })}
                      className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-semibold text-on-surface hover:border-secondary"
                    >
                      ← Sebelumnya
                    </Link>
                  ) : null}
                  {data.page < data.totalPages ? (
                    <Link
                      href={buildBlogUrl({ page: data.page + 1 })}
                      className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-semibold text-on-surface hover:border-secondary"
                    >
                      Berikutnya →
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
