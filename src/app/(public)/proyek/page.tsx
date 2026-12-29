import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { FavoriteButton } from "@/components/public/FavoriteButton";
import { PageViewTracker } from "@/components/public/PageViewTracker";
import { ShareButton } from "@/components/public/ShareButton";
import { getPublicHomeData, parseStringArray } from "@/lib/public/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Semua Proyek WebApp",
  description:
    "Jelajahi seluruh daftar proyek WebApp open-source JawaDev berdasarkan status Rilis, Progres, Update, dan Plan.",
  alternates: { canonical: "/proyek" },
};

interface ProjectsArchivePageProps {
  searchParams: Promise<{ status?: string; page?: string }>;
}

const STATUS_TABS = [
  { key: "", label: "Semua" },
  { key: "rilis", label: "Rilis" },
  { key: "progres", label: "Progres" },
  { key: "update", label: "Update" },
  { key: "plan", label: "Plan" },
] as const;

export default async function ProjectsArchivePage({
  searchParams,
}: ProjectsArchivePageProps) {
  const params = await searchParams;
  const activeStatus = params.status ?? "";
  const currentPage = Math.max(1, Number(params.page) || 1);

  const data = await getPublicHomeData({
    status: activeStatus || undefined,
    page: currentPage,
    pageSize: 9,
  });

  function tabCount(key: string): number {
    if (key === "") return data.statusCounts.semua;
    if (key === "rilis") return data.statusCounts.rilis;
    if (key === "progres") return data.statusCounts.progres;
    if (key === "update") return data.statusCounts.update;
    if (key === "plan") return data.statusCounts.plan;
    return 0;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <PageViewTracker path="/proyek" targetType="page" />

      <div className="mb-6 flex items-center justify-between text-xs text-on-surface-variant">
        <Link
          href="/"
          className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-semibold text-on-surface hover:border-secondary hover:text-secondary"
        >
          ← Kembali ke Beranda
        </Link>
        <span>Menampilkan {data.filteredTotal} proyek</span>
      </div>

      <section className="space-y-6 border-b border-outline-variant/60 pb-8">
        <div className="space-y-2">
          <h1 className="font-heading text-3xl font-bold text-primary sm:text-4xl">
            Semua Proyek WebApp Publik
          </h1>
          <p className="max-w-2xl text-sm text-on-surface-variant sm:text-base">
            Daftar lengkap proyek open-source JawaDev yang siap dipakai, sedang
            dibangun, diperbarui, atau dalam tahap perencanaan.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => {
            const isSelected = activeStatus === tab.key;
            const href = tab.key ? `/proyek?status=${tab.key}` : "/proyek";
            return (
              <Link
                key={tab.key || "all"}
                href={href}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  isSelected
                    ? "bg-primary text-on-primary"
                    : "border border-outline-variant bg-surface-card text-on-surface-variant hover:border-secondary hover:text-secondary"
                }`}
              >
                {tab.label} ({tabCount(tab.key)})
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mt-8">
        {data.projects.length === 0 ? (
          <Card className="py-14 text-center">
            <h2 className="font-heading text-xl font-bold text-primary">
              Belum ada proyek untuk status ini
            </h2>
            <p className="mt-2 text-sm text-on-surface-variant">
              Coba pilih filter &ldquo;Semua&rdquo; untuk melihat seluruh proyek.
            </p>
            {activeStatus ? (
              <div className="mt-5">
                <Button href="/proyek" variant="secondary">
                  Tampilkan Semua Proyek
                </Button>
              </div>
            ) : null}
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {data.projects.map((project) => {
                const stack = parseStringArray(project.techStackJson);
                return (
                  <Card
                    key={project.id}
                    className="flex flex-col justify-between p-5 hover:border-secondary/60"
                  >
                    <div className="space-y-4">
                      {project.thumbnailUrl ? (
                        <Link
                          href={`/proyek/${project.slug}`}
                          className="relative block aspect-[16/10] w-full overflow-hidden rounded-[12px]"
                        >
                          <Image
                            src={project.thumbnailUrl}
                            alt={`Pratinjau ${project.title}`}
                            fill
                            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                            className="object-cover transition-transform duration-200 hover:scale-[1.02]"
                          />
                        </Link>
                      ) : null}

                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/proyek/${project.slug}`}
                            className="font-heading text-xl font-bold text-primary transition-colors hover:text-secondary"
                          >
                            {project.title}
                          </Link>
                          <p className="mt-0.5 truncate font-code text-xs text-on-surface-variant">
                            {project.version}
                            {project.repoLabel ? ` · ${project.repoLabel}` : ""}
                          </p>
                        </div>
                        <StatusBadge status={project.lifecycleStatus} />
                      </div>

                      <p className="line-clamp-3 text-sm leading-relaxed text-on-surface-variant">
                        {project.summary}
                      </p>

                      {stack.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {stack.slice(0, 4).map((tech) => (
                            <span
                              key={tech}
                              className="rounded-[8px] border border-outline-variant/70 bg-surface-low px-2.5 py-0.5 font-code text-[11px] font-medium text-on-surface-variant"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-6 space-y-3 border-t border-outline-variant/60 pt-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-code text-[11px] text-on-surface-variant">
                          {new Date(
                            project.publishedAt ?? project.createdAt
                          ).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <FavoriteButton
                            targetType="project"
                            targetId={project.id}
                            initialCount={project.favoritesCount}
                          />
                          <ShareButton
                            title={project.title}
                            path={`/proyek/${project.slug}`}
                            compact
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/proyek/${project.slug}`}
                          className="flex-1 rounded-[12px] bg-primary px-3.5 py-2 text-center text-xs font-semibold text-on-primary transition-opacity hover:opacity-90"
                        >
                          Detail Proyek
                        </Link>
                        {project.githubUrl ? (
                          <a
                            href={project.githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-[12px] border border-outline-variant bg-surface-card px-3.5 py-2 text-xs font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary"
                          >
                            GitHub
                          </a>
                        ) : null}
                      </div>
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
                <div className="flex gap-2">
                  {data.page > 1 ? (
                    <Link
                      href={`/proyek?${new URLSearchParams({
                        ...(activeStatus ? { status: activeStatus } : {}),
                        page: String(data.page - 1),
                      }).toString()}`}
                      className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-semibold text-on-surface hover:border-secondary"
                    >
                      ← Sebelumnya
                    </Link>
                  ) : null}
                  {data.page < data.totalPages ? (
                    <Link
                      href={`/proyek?${new URLSearchParams({
                        ...(activeStatus ? { status: activeStatus } : {}),
                        page: String(data.page + 1),
                      }).toString()}`}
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
