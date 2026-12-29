"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";

export interface RankedProjectItem {
  id: string;
  title: string;
  slug: string;
  repoLabel: string | null;
  thumbnailUrl: string | null;
  lifecycleStatus: "rilis" | "progres" | "update" | "plan";
  version: string;
  views30d: number;
}

export interface RankedArticleItem {
  id: string;
  title: string;
  slug: string;
  publishStatus: "draft" | "pending" | "publish" | "schedule" | "trash";
  category: { name: string };
  views30d: number;
}

interface DashboardRankTablesProps {
  projects: RankedProjectItem[];
  articles: RankedArticleItem[];
}

const ARTICLE_STATUS_BADGE: Record<
  RankedArticleItem["publishStatus"],
  { label: string; className: string }
> = {
  publish: {
    label: "Terbit",
    className:
      "bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300",
  },
  draft: {
    label: "Draf",
    className:
      "bg-[var(--status-progress-bg)] text-[var(--status-progress)] dark:bg-amber-950/60 dark:text-amber-300",
  },
  pending: {
    label: "Review",
    className:
      "bg-[var(--status-update-bg)] text-[var(--status-update)] dark:bg-blue-950/60 dark:text-blue-300",
  },
  schedule: {
    label: "Terjadwal",
    className:
      "bg-[var(--status-plan-bg)] text-[var(--status-plan)] dark:bg-slate-800 dark:text-slate-300",
  },
  trash: {
    label: "Sampah",
    className: "bg-error-container text-on-error-container",
  },
};

function PencilIcon() {
  return (
    <svg
      className="h-3.5 w-3.5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      className="pointer-events-none h-3.5 w-3.5 text-on-surface-variant"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

export function DashboardRankTables({
  projects,
  articles,
}: DashboardRankTablesProps) {
  const [projectSearch, setProjectSearch] = useState("");
  const [projectStatus, setProjectStatus] = useState<string>("all");

  const [articleSearch, setArticleSearch] = useState("");
  const [articleStatus, setArticleStatus] = useState<string>("all");

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (projectStatus !== "all" && p.lifecycleStatus !== projectStatus) {
          return false;
        }
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          (p.repoLabel ?? "").toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q)
        );
      })
      .slice(0, 5);
  }, [projects, projectSearch, projectStatus]);

  const filteredArticles = useMemo(() => {
    const q = articleSearch.trim().toLowerCase();
    return articles
      .filter((a) => {
        if (articleStatus !== "all" && a.publishStatus !== articleStatus) {
          return false;
        }
        if (!q) return true;
        return (
          a.title.toLowerCase().includes(q) ||
          a.slug.toLowerCase().includes(q) ||
          a.category.name.toLowerCase().includes(q)
        );
      })
      .slice(0, 5);
  }, [articles, articleSearch, articleStatus]);

  return (
    <div className="space-y-6">
      {/* ==================== RANK PORTOFOLIO ==================== */}
      {/* Mobile View (Stitch Mobile Card List) */}
      <section className="space-y-3 md:hidden" aria-label="Rank Portofolio">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-heading text-lg font-bold text-primary">
              Rank Portofolio
            </h2>
            <p className="text-xs text-on-surface-variant">
              Kunjungan 1 bulan terakhir
            </p>
          </div>
          <select
            value={projectStatus}
            onChange={(e) => setProjectStatus(e.target.value)}
            aria-label="Filter status portofolio"
            className="h-9 rounded-[10px] border border-outline-variant bg-surface-card px-2.5 text-xs font-semibold text-on-surface focus:border-secondary focus:outline-none"
          >
            <option value="all">Semua</option>
            <option value="rilis">Rilis</option>
            <option value="update">Update</option>
            <option value="progres">Progres</option>
            <option value="plan">Plan</option>
          </select>
        </div>

        {filteredProjects.length === 0 ? (
          <Card className="py-6 text-center text-xs text-on-surface-variant">
            Tidak ada portofolio yang cocok.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {filteredProjects.map((p, idx) => (
              <div
                key={p.id}
                className="flex items-center gap-3 rounded-[16px] border border-outline-variant/80 bg-surface-card p-3.5"
              >
                <span
                  className={`w-6 shrink-0 font-code text-xs font-bold ${
                    idx < 3 ? "text-secondary" : "text-on-surface-variant"
                  }`}
                >
                  #{idx + 1}
                </span>

                {p.thumbnailUrl ? (
                  <Image
                    src={p.thumbnailUrl}
                    alt={`Thumbnail ${p.title}`}
                    width={40}
                    height={40}
                    className="h-10 w-10 shrink-0 rounded-[10px] border border-outline-variant/70 object-cover"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant/70 bg-surface-low font-heading text-xs font-bold text-primary">
                    {p.title.slice(0, 2).toUpperCase()}
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-on-surface">
                    {p.title}
                  </p>
                  <p className="truncate font-code text-[11px] text-on-surface-variant">
                    {p.views30d.toLocaleString("id-ID")} kunjungan · {p.version}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <StatusBadge status={p.lifecycleStatus} />
                  <Link
                    href={`/admin/projects/${p.id}/edit`}
                    aria-label={`Ubah ${p.title}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card text-on-surface transition-colors hover:border-secondary hover:text-secondary"
                  >
                    <PencilIcon />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Desktop View (Stitch Desktop Table Card) */}
      <Card className="hidden space-y-4 md:block">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-lg font-bold text-primary">
              Rank Portofolio
            </h2>
            <p className="text-xs text-on-surface-variant">
              Diurutkan berdasarkan jumlah kunjungan 1 bulan terakhir.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-48 sm:flex-none">
              <span className="absolute top-1/2 left-3 -translate-y-1/2">
                <SearchIcon />
              </span>
              <input
                type="search"
                value={projectSearch}
                onChange={(e) => setProjectSearch(e.target.value)}
                placeholder="Cari portofolio..."
                aria-label="Cari portofolio"
                className="h-9 w-full rounded-[10px] border border-outline-variant bg-surface-low pr-3 pl-8 text-xs text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:outline-none"
              />
            </div>

            <select
              value={projectStatus}
              onChange={(e) => setProjectStatus(e.target.value)}
              aria-label="Filter status portofolio"
              className="h-9 rounded-[10px] border border-outline-variant bg-surface-card px-2.5 text-xs font-semibold text-on-surface focus:border-secondary focus:outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="rilis">Rilis</option>
              <option value="update">Update</option>
              <option value="progres">Progres</option>
              <option value="plan">Plan</option>
            </select>

            <Link
              href="/admin/projects"
              className="inline-flex h-9 items-center rounded-[10px] border border-secondary/40 bg-surface-card px-3 text-xs font-semibold text-secondary transition-colors hover:border-secondary hover:bg-primary-container/40"
            >
              Lihat Semua
            </Link>
          </div>
        </div>

        {filteredProjects.length === 0 ? (
          <p className="py-6 text-center text-xs text-on-surface-variant">
            Tidak ada portofolio yang cocok dengan filter saat ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-outline-variant/70 text-[11px] font-semibold text-on-surface-variant">
                <tr>
                  <th className="py-2.5 pr-3">Rank</th>
                  <th className="py-2.5 pr-3">Portofolio</th>
                  <th className="py-2.5 pr-3">Pengunjung (1 Bln)</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 pr-3">Versi</th>
                  <th className="py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/45">
                {filteredProjects.map((p, idx) => (
                  <tr
                    key={p.id}
                    className="transition-colors hover:bg-surface-low/60"
                  >
                    <td
                      className={`py-3 pr-3 font-code font-bold ${
                        idx < 3 ? "text-secondary" : "text-on-surface-variant"
                      }`}
                    >
                      #{idx + 1}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        {p.thumbnailUrl ? (
                          <Image
                            src={p.thumbnailUrl}
                            alt={`Thumbnail ${p.title}`}
                            width={38}
                            height={38}
                            className="h-9 w-9 shrink-0 rounded-[8px] border border-outline-variant/70 object-cover"
                          />
                        ) : (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-outline-variant/70 bg-surface-low font-heading text-xs font-bold text-primary">
                            {p.title.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-on-surface">
                            {p.title}
                          </p>
                          <p className="truncate font-code text-[11px] text-on-surface-variant">
                            {p.repoLabel || `/proyek/${p.slug}`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-3 font-code font-semibold text-on-surface">
                      {p.views30d.toLocaleString("id-ID")} kunjungan
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge status={p.lifecycleStatus} />
                    </td>
                    <td className="py-3 pr-3 font-code text-on-surface-variant">
                      {p.version}
                    </td>
                    <td className="py-3 text-right">
                      <Link
                        href={`/admin/projects/${p.id}/edit`}
                        className="inline-flex items-center gap-1.5 rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1.5 font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary"
                      >
                        <PencilIcon />
                        <span>Ubah</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ==================== RANK BLOG & ARTIKEL ==================== */}
      {/* Mobile View (Stitch Mobile Card List) */}
      <section className="space-y-3 md:hidden" aria-label="Rank Blog dan Artikel">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-heading text-lg font-bold text-primary">
              Rank Blog &amp; Artikel
            </h2>
            <p className="text-xs text-on-surface-variant">
              Pembaca 1 bulan terakhir
            </p>
          </div>
          <select
            value={articleStatus}
            onChange={(e) => setArticleStatus(e.target.value)}
            aria-label="Filter status artikel"
            className="h-9 rounded-[10px] border border-outline-variant bg-surface-card px-2.5 text-xs font-semibold text-on-surface focus:border-secondary focus:outline-none"
          >
            <option value="all">Semua</option>
            <option value="publish">Terbit</option>
            <option value="draft">Draf</option>
            <option value="pending">Review</option>
            <option value="schedule">Terjadwal</option>
          </select>
        </div>

        {filteredArticles.length === 0 ? (
          <Card className="py-6 text-center text-xs text-on-surface-variant">
            Tidak ada artikel yang cocok.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {filteredArticles.map((a, idx) => {
              const statusMeta = ARTICLE_STATUS_BADGE[a.publishStatus];
              return (
                <div
                  key={a.id}
                  className="flex items-center gap-3 rounded-[16px] border border-outline-variant/80 bg-surface-card p-3.5"
                >
                  <span
                    className={`w-6 shrink-0 font-code text-xs font-bold ${
                      idx < 3 ? "text-secondary" : "text-on-surface-variant"
                    }`}
                  >
                    #{idx + 1}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug text-on-surface">
                      {a.title}
                    </p>
                    <p className="mt-0.5 truncate font-code text-[11px] text-on-surface-variant">
                      {a.views30d.toLocaleString("id-ID")} dibaca ·{" "}
                      {a.category.name}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>
                    <Link
                      href={`/admin/articles/${a.id}/edit`}
                      aria-label={`Ubah ${a.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card text-on-surface transition-colors hover:border-secondary hover:text-secondary"
                    >
                      <PencilIcon />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Desktop View (Stitch Desktop Table Card) */}
      <Card className="hidden space-y-4 md:block">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-lg font-bold text-primary">
              Rank Blog &amp; Artikel
            </h2>
            <p className="text-xs text-on-surface-variant">
              Diurutkan berdasarkan jumlah pembaca terbanyak 1 bulan terakhir.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-48 sm:flex-none">
              <span className="absolute top-1/2 left-3 -translate-y-1/2">
                <SearchIcon />
              </span>
              <input
                type="search"
                value={articleSearch}
                onChange={(e) => setArticleSearch(e.target.value)}
                placeholder="Cari artikel..."
                aria-label="Cari artikel"
                className="h-9 w-full rounded-[10px] border border-outline-variant bg-surface-low pr-3 pl-8 text-xs text-on-surface placeholder:text-on-surface-variant focus:border-secondary focus:outline-none"
              />
            </div>

            <select
              value={articleStatus}
              onChange={(e) => setArticleStatus(e.target.value)}
              aria-label="Filter status artikel"
              className="h-9 rounded-[10px] border border-outline-variant bg-surface-card px-2.5 text-xs font-semibold text-on-surface focus:border-secondary focus:outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="publish">Terbit</option>
              <option value="draft">Draf</option>
              <option value="pending">Review</option>
              <option value="schedule">Terjadwal</option>
            </select>

            <Link
              href="/admin/articles"
              className="inline-flex h-9 items-center rounded-[10px] border border-secondary/40 bg-surface-card px-3 text-xs font-semibold text-secondary transition-colors hover:border-secondary hover:bg-primary-container/40"
            >
              Lihat Semua
            </Link>
          </div>
        </div>

        {filteredArticles.length === 0 ? (
          <p className="py-6 text-center text-xs text-on-surface-variant">
            Tidak ada artikel yang cocok dengan filter saat ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-outline-variant/70 text-[11px] font-semibold text-on-surface-variant">
                <tr>
                  <th className="py-2.5 pr-3">Rank</th>
                  <th className="py-2.5 pr-3">Blog &amp; Artikel</th>
                  <th className="py-2.5 pr-3">Pembaca (1 Bln)</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 pr-3">Kategori</th>
                  <th className="py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/45">
                {filteredArticles.map((a, idx) => {
                  const statusMeta = ARTICLE_STATUS_BADGE[a.publishStatus];
                  return (
                    <tr
                      key={a.id}
                      className="transition-colors hover:bg-surface-low/60"
                    >
                      <td
                        className={`py-3 pr-3 font-code font-bold ${
                          idx < 3 ? "text-secondary" : "text-on-surface-variant"
                        }`}
                      >
                        #{idx + 1}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-on-surface">
                          {a.title}
                        </p>
                        <p className="font-code text-[11px] text-on-surface-variant">
                          /blog/{a.slug}
                        </p>
                      </td>
                      <td className="py-3 pr-3 font-code font-semibold text-on-surface">
                        {a.views30d.toLocaleString("id-ID")} dibaca
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-on-surface-variant">
                        {a.category.name}
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          href={`/admin/articles/${a.id}/edit`}
                          className="inline-flex items-center gap-1.5 rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1.5 font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary"
                        >
                          <PencilIcon />
                          <span>Ubah</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
