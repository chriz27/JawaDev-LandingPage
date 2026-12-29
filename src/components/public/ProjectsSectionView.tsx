import Image from "next/image";
import Link from "next/link";
import type { ProjectLifecycleStatus } from "@prisma/client";
import { FavoriteButton } from "@/components/public/FavoriteButton";
import { ShareButton } from "@/components/public/ShareButton";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";

export interface ProjectsSectionConfig {
  title: string;
  subtitle: string;
  showStatusTabs: boolean;
  maxItems: number;
  columnsDesktop: 2 | 3;
  showViewAllButton: boolean;
  viewAllLabel: string;
  viewAllUrl: string;
}

export interface ProjectCardItem {
  id: string;
  title: string;
  slug: string;
  repoLabel: string | null;
  summary: string;
  techStack: string[];
  lifecycleStatus: ProjectLifecycleStatus;
  version: string;
  githubUrl: string | null;
  thumbnailUrl: string | null;
  favoritesCount: number;
  dateLabel: string;
}

export interface ProjectStatusCounts {
  semua: number;
  rilis: number;
  progres: number;
  update: number;
  plan: number;
}

export const DEFAULT_PROJECTS_TITLE = "Daftar Proyek WebApp Publik";
export const DEFAULT_PROJECTS_SUBTITLE =
  "Pilih status di bawah untuk melihat aplikasi yang sudah siap dipakai, sedang dirakit, baru diperbarui, atau masih dalam tahap perencanaan ide.";

export function parseProjectsSectionConfig(
  contentJson: Record<string, unknown>
): ProjectsSectionConfig {
  const rawMax = Number(contentJson.maxItems);
  const maxItems =
    Number.isFinite(rawMax) && rawMax >= 1 && rawMax <= 12
      ? Math.floor(rawMax)
      : 6;
  const columnsDesktop = Number(contentJson.columnsDesktop) === 2 ? 2 : 3;

  return {
    title:
      typeof contentJson.title === "string" && contentJson.title.trim()
        ? contentJson.title.trim()
        : DEFAULT_PROJECTS_TITLE,
    subtitle:
      typeof contentJson.subtitle === "string"
        ? contentJson.subtitle.trim()
        : DEFAULT_PROJECTS_SUBTITLE,
    showStatusTabs: contentJson.showStatusTabs !== false,
    maxItems,
    columnsDesktop,
    showViewAllButton: contentJson.showViewAllButton !== false,
    viewAllLabel:
      typeof contentJson.viewAllLabel === "string" &&
      contentJson.viewAllLabel.trim()
        ? contentJson.viewAllLabel.trim()
        : "Lihat Semua Proyek →",
    viewAllUrl:
      typeof contentJson.viewAllUrl === "string" &&
      contentJson.viewAllUrl.trim()
        ? contentJson.viewAllUrl.trim()
        : "/proyek",
  };
}

const STATUS_TABS = [
  { key: "", label: "Semua" },
  { key: "rilis", label: "Rilis" },
  { key: "progres", label: "Progres" },
  { key: "update", label: "Update" },
  { key: "plan", label: "Plan" },
] as const;

interface ProjectsSectionViewProps {
  config: ProjectsSectionConfig;
  projects: ProjectCardItem[];
  statusCounts: ProjectStatusCounts;
  activeStatus?: string;
  page?: number;
  totalPages?: number;
  filteredTotal?: number;
  databaseConnected?: boolean;
  previewMode?: boolean;
  forceMobileLayout?: boolean;
  onSelectPreviewStatus?: (status: string) => void;
}

export function ProjectsSectionView({
  config,
  projects,
  statusCounts,
  activeStatus = "",
  page = 1,
  totalPages = 1,
  filteredTotal = projects.length,
  databaseConnected = true,
  previewMode = false,
  forceMobileLayout = false,
  onSelectPreviewStatus,
}: ProjectsSectionViewProps) {
  function tabCount(key: string): number {
    if (key === "") return statusCounts.semua;
    if (key === "rilis") return statusCounts.rilis;
    if (key === "progres") return statusCounts.progres;
    if (key === "update") return statusCounts.update;
    if (key === "plan") return statusCounts.plan;
    return 0;
  }

  const visibleProjects = previewMode
    ? projects
        .filter((p) => !activeStatus || p.lifecycleStatus === activeStatus)
        .slice(0, config.maxItems)
    : projects;

  const gridClass = forceMobileLayout
    ? "grid grid-cols-1 gap-5"
    : config.columnsDesktop === 2
      ? "grid grid-cols-1 gap-6 md:grid-cols-2"
      : "grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3";

  const headerClass = forceMobileLayout
    ? "flex flex-col justify-between gap-4"
    : "flex flex-col justify-between gap-4 md:flex-row md:items-end";

  return (
    <section id={previewMode ? undefined : "proyek"} className="scroll-mt-24 space-y-6">
      <div className={headerClass}>
        <div className="space-y-1.5">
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

        {config.showStatusTabs ? (
          <div
            role="tablist"
            aria-label="Filter status proyek"
            className="flex flex-wrap gap-2"
          >
            {STATUS_TABS.map((tab) => {
              const isSelected = activeStatus === tab.key;
              const tabCls = `rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                isSelected
                  ? "bg-primary text-on-primary"
                  : "border border-outline-variant bg-surface-card text-on-surface-variant hover:border-secondary hover:text-secondary"
              }`;

              if (previewMode) {
                return (
                  <button
                    key={tab.key || "all"}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => onSelectPreviewStatus?.(tab.key)}
                    className={tabCls}
                  >
                    {tab.label} ({tabCount(tab.key)})
                  </button>
                );
              }

              const href = tab.key ? `/?status=${tab.key}#proyek` : "/#proyek";
              return (
                <Link
                  key={tab.key || "all"}
                  href={href}
                  role="tab"
                  aria-selected={isSelected}
                  className={tabCls}
                >
                  {tab.label} ({tabCount(tab.key)})
                </Link>
              );
            })}
          </div>
        ) : null}
      </div>

      {visibleProjects.length === 0 ? (
        <Card className="py-12 text-center">
          <p className="font-heading text-lg font-semibold text-primary">
            {databaseConnected
              ? "Belum ada proyek terpublikasi untuk filter ini."
              : "Database belum terhubung di environment lokal."}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-on-surface-variant">
            {databaseConnected
              ? "Coba pilih filter 'Semua' atau tambahkan proyek baru melalui CMS Admin."
              : "Isi DATABASE_URL di .env lalu jalankan `npm run db:seed` untuk mengisi proyek awal."}
          </p>
          {activeStatus && !previewMode ? (
            <div className="mt-5">
              <Button href="/#proyek" variant="outline">
                Tampilkan Semua Proyek
              </Button>
            </div>
          ) : null}
        </Card>
      ) : (
        <>
          <div className={gridClass}>
            {visibleProjects.map((project) => (
              <Card
                key={project.id}
                className="flex flex-col justify-between p-5 hover:border-secondary/60"
              >
                <div className="space-y-4">
                  {project.thumbnailUrl ? (
                    previewMode ? (
                      <div className="relative block aspect-[16/10] w-full overflow-hidden rounded-[12px]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={project.thumbnailUrl}
                          alt={`Pratinjau ${project.title}`}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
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
                    )
                  ) : null}

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {previewMode ? (
                        <span className="font-heading text-xl font-bold text-primary">
                          {project.title}
                        </span>
                      ) : (
                        <Link
                          href={`/proyek/${project.slug}`}
                          className="font-heading text-xl font-bold text-primary transition-colors hover:text-secondary"
                        >
                          {project.title}
                        </Link>
                      )}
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

                  {project.techStack.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {project.techStack.slice(0, 4).map((tech) => (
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
                      {project.dateLabel}
                    </span>
                    {previewMode ? (
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-[8px] border border-outline-variant px-2 py-1 font-code text-[11px] text-on-surface-variant">
                          ♡ {project.favoritesCount}
                        </span>
                      </div>
                    ) : (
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
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {previewMode ? (
                      <span className="flex-1 rounded-[12px] bg-primary px-3.5 py-2 text-center text-xs font-semibold text-on-primary">
                        Detail Proyek
                      </span>
                    ) : (
                      <Link
                        href={`/proyek/${project.slug}`}
                        className="flex-1 rounded-[12px] bg-primary px-3.5 py-2 text-center text-xs font-semibold text-on-primary transition-opacity hover:opacity-90"
                      >
                        Detail Proyek
                      </Link>
                    )}
                    {project.githubUrl ? (
                      previewMode ? (
                        <span className="rounded-[12px] border border-outline-variant bg-surface-card px-3.5 py-2 text-xs font-semibold text-on-surface">
                          GitHub
                        </span>
                      ) : (
                        <a
                          href={project.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-[12px] border border-outline-variant bg-surface-card px-3.5 py-2 text-xs font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary"
                        >
                          GitHub
                        </a>
                      )
                    ) : null}
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {!previewMode && totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2 text-xs text-on-surface-variant">
              <span>
                Halaman {page} dari {totalPages} ({filteredTotal} proyek)
              </span>
              <div className="flex items-center gap-2">
                {page > 1 ? (
                  <Link
                    href={`/?${new URLSearchParams({
                      ...(activeStatus ? { status: activeStatus } : {}),
                      page: String(page - 1),
                    }).toString()}#proyek`}
                    className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-semibold text-on-surface hover:border-secondary"
                  >
                    ← Sebelumnya
                  </Link>
                ) : null}
                {page < totalPages ? (
                  <Link
                    href={`/?${new URLSearchParams({
                      ...(activeStatus ? { status: activeStatus } : {}),
                      page: String(page + 1),
                    }).toString()}#proyek`}
                    className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-semibold text-on-surface hover:border-secondary"
                  >
                    Berikutnya →
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}

          {config.showViewAllButton ? (
            <div className="flex justify-center pt-4">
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
        </>
      )}
    </section>
  );
}
