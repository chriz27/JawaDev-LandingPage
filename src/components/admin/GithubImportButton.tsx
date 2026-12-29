"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type {
  GithubRepoSummary,
  ImportedProjectDraft,
} from "@/lib/cms/github-import";

interface GithubImportButtonProps {
  enabled?: boolean;
}

export function GithubImportButton({ enabled = true }: GithubImportButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingReviewRepo, setLoadingReviewRepo] = useState<string | null>(
    null
  );
  const [reviewDraft, setReviewDraft] = useState<ImportedProjectDraft | null>(
    null
  );
  const [proceeding, setProceeding] = useState(false);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [hasApiToken, setHasApiToken] = useState(false);
  const [repos, setRepos] = useState<GithubRepoSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  async function loadRepos() {
    setLoading(true);
    setError(null);
    setReviewDraft(null);
    try {
      const res = await fetch("/api/admin/projects/github-import", {
        cache: "no-store",
      });
      const text = await res.text();
      let data: {
        ok?: boolean;
        connected?: boolean;
        username?: string | null;
        hasApiToken?: boolean;
        repos?: GithubRepoSummary[];
        error?: string;
      } = {};
      try {
        data = JSON.parse(text) as typeof data;
      } catch {
        setError(
          `Respons server tidak valid (HTTP ${res.status}). Silakan muat ulang halaman.`
        );
        setRepos([]);
        return;
      }
      if (!res.ok || !data.ok) {
        setConnected(data.connected ?? true);
        setUsername(data.username ?? null);
        setHasApiToken(Boolean(data.hasApiToken));
        setError(data.error ?? "Gagal memuat daftar repositori GitHub.");
        setRepos([]);
      } else {
        setConnected(Boolean(data.connected));
        setUsername(data.username ?? null);
        setHasApiToken(Boolean(data.hasApiToken));
        setRepos(data.repos ?? []);
      }
    } catch {
      setError("Gagal terhubung ke server untuk mengambil daftar repo GitHub.");
    } finally {
      setLoading(false);
    }
  }

  function handleOpen() {
    setOpen(true);
    setReviewDraft(null);
    setProceeding(false);
    void loadRepos();
  }

  // Langkah 1 -> Langkah 2: Ambil detail 1 repo untuk tampilan REVIEW (belum simpan ke DB)
  async function handleReviewRepo(fullName: string) {
    setLoadingReviewRepo(fullName);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/projects/github-import?repo=${encodeURIComponent(fullName)}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as {
        ok?: boolean;
        draft?: ImportedProjectDraft;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.draft) {
        setError(data.error ?? "Gagal mengambil pratinjau repositori.");
      } else {
        setReviewDraft(data.draft);
      }
    } catch {
      setError("Gagal mengambil pratinjau repositori dari GitHub.");
    } finally {
      setLoadingReviewRepo(null);
    }
  }

  // Langkah 2 -> Form Tambah Proyek (masih belum disimpan ke DB sampai admin klik Simpan)
  function handleProceedToForm() {
    if (!reviewDraft) return;
    setProceeding(true);
    setOpen(false);
    router.push(
      `/admin/projects/new?githubRepo=${encodeURIComponent(reviewDraft.repoLabel)}`
    );
  }

  const filteredRepos = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return repos;
    return repos.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.fullName.toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q) ||
        (r.language ?? "").toLowerCase().includes(q)
    );
  }, [repos, search]);

  return (
    <>
      <button
        type="button"
        disabled={!enabled}
        onClick={handleOpen}
        title={
          enabled
            ? "Import proyek langsung dari repositori GitHub Anda"
            : "Integrasi GitHub belum aktif — atur di menu Pengaturan Situs terlebih dahulu"
        }
        className={`inline-flex h-10 items-center gap-1.5 rounded-[12px] border px-3.5 text-xs font-semibold transition-colors sm:text-sm ${
          enabled
            ? "border-outline-variant bg-surface-card text-on-surface hover:border-secondary hover:text-secondary"
            : "cursor-not-allowed border-outline-variant/60 bg-surface-low text-on-surface-variant opacity-55"
        }`}
      >
        <svg
          className="h-4 w-4 fill-current"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.26 5.67.42.36.79 1.06.79 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
        </svg>
        <span className="hidden sm:inline">Import dari GitHub</span>
        <span className="sm:hidden">GitHub</span>
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Import Proyek dari GitHub"
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
              onClick={() => !loadingReviewRepo && !proceeding && setOpen(false)}
            >
          <div
            className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-[20px] border border-outline-variant bg-surface-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="flex items-start justify-between gap-3 border-b border-outline-variant/70 px-5 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-heading text-lg font-bold text-primary">
                    {reviewDraft
                      ? "Review Data Import GitHub"
                      : "Import Proyek dari GitHub"}
                  </h2>
                  {username ? (
                    <span className="rounded-full bg-primary-container px-2.5 py-0.5 font-code text-[11px] font-semibold text-secondary">
                      @{username}
                    </span>
                  ) : null}
                  {hasApiToken ? (
                    <span className="rounded-full bg-[var(--status-release-bg)] px-2.5 py-0.5 font-code text-[11px] font-semibold text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300">
                      API Token Aktif
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  {reviewDraft
                    ? "Tinjau seluruh data hasil ekstraksi GitHub sebelum diteruskan ke formulir. Data belum disimpan ke database."
                    : "Pilih satu repositori aktif & publik yang belum ada di daftar proyek CMS."}
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(loadingReviewRepo) || proceeding}
                onClick={() => setOpen(false)}
                aria-label="Tutup modal"
                className="rounded-[10px] border border-outline-variant px-2.5 py-1 text-xs font-semibold text-on-surface-variant hover:border-secondary hover:text-primary"
              >
                ✕
              </button>
            </div>

            {/* Body Modal */}
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {reviewDraft ? (
                /* ================= LANGKAH 2: TAMPILAN REVIEW ================= */
                <div className="space-y-4">
                  <div className="rounded-[12px] border border-amber-500/40 bg-[var(--status-progress-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--status-progress)] dark:bg-amber-950/50 dark:text-amber-300">
                    Mode Review (1 Repo) — Data di bawah ini masih berupa
                    pratinjau dan <strong>belum disimpan</strong> ke database.
                  </div>

                  {/* Preview Header + Thumbnail */}
                  <div className="grid grid-cols-1 gap-4 rounded-[14px] border border-outline-variant/80 bg-surface-low p-4 sm:grid-cols-12">
                    {reviewDraft.thumbnailUrl ? (
                      <div className="relative aspect-[16/9] overflow-hidden rounded-[10px] border border-outline-variant/70 bg-surface-card sm:col-span-5">
                        <Image
                          src={reviewDraft.thumbnailUrl}
                          alt={`Pratinjau ${reviewDraft.title}`}
                          fill
                          sizes="(max-width: 640px) 100vw, 280px"
                          className="object-cover"
                        />
                      </div>
                    ) : null}

                    <div className="space-y-2 sm:col-span-7">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-base font-bold text-primary">
                          {reviewDraft.title}
                        </h3>
                        <span className="rounded-full bg-primary-container px-2.5 py-0.5 font-code text-[11px] font-semibold uppercase text-secondary">
                          {reviewDraft.lifecycleStatus}
                        </span>
                        <span className="font-code text-xs text-on-surface-variant">
                          {reviewDraft.version}
                        </span>
                      </div>
                      <p className="font-code text-[11px] text-on-surface-variant">
                        Slug: /proyek/{reviewDraft.slug} · Repo:{" "}
                        {reviewDraft.repoLabel}
                      </p>
                      <p className="text-xs leading-relaxed text-on-surface">
                        {reviewDraft.summary}
                      </p>
                      <div className="flex flex-wrap gap-3 pt-1 font-code text-[11px]">
                        <a
                          href={reviewDraft.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-secondary hover:underline"
                        >
                          GitHub ↗
                        </a>
                        {reviewDraft.demoUrl ? (
                          <a
                            href={reviewDraft.demoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-secondary hover:underline"
                          >
                            Demo Live ↗
                          </a>
                        ) : (
                          <span className="text-on-surface-variant">
                            Demo URL: (belum diisi di repo)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Tech Stack & Fitur */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2 rounded-[14px] border border-outline-variant/80 bg-surface-low p-4">
                      <p className="text-xs font-bold text-primary">
                        Tech Stack Terdeteksi
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {reviewDraft.techStackText
                          .split(",")
                          .map((t) => t.trim())
                          .filter(Boolean)
                          .map((tech) => (
                            <span
                              key={tech}
                              className="rounded-full border border-outline-variant bg-surface-card px-2.5 py-0.5 font-code text-[11px] text-on-surface"
                            >
                              {tech}
                            </span>
                          ))}
                      </div>
                    </div>

                    <div className="space-y-2 rounded-[14px] border border-outline-variant/80 bg-surface-low p-4">
                      <p className="text-xs font-bold text-primary">
                        Fitur Utama
                      </p>
                      <ul className="list-disc space-y-1 pl-4 text-xs text-on-surface-variant">
                        {reviewDraft.featuresText
                          .split("\n")
                          .map((f) => f.trim())
                          .filter(Boolean)
                          .slice(0, 5)
                          .map((feat) => (
                            <li key={feat}>{feat}</li>
                          ))}
                      </ul>
                    </div>
                  </div>

                  {/* Panduan Instalasi & Deskripsi */}
                  <div className="space-y-2 rounded-[14px] border border-outline-variant/80 bg-surface-low p-4">
                    <p className="text-xs font-bold text-primary">
                      Panduan Instalasi Lokal
                    </p>
                    <pre className="max-h-32 overflow-auto rounded-[10px] bg-[#0B0D11] p-3 font-code text-[11px] text-[#E4E2E5]">
                      {reviewDraft.localSetupMd}
                    </pre>
                  </div>

                  <div className="space-y-2 rounded-[14px] border border-outline-variant/80 bg-surface-low p-4">
                    <p className="text-xs font-bold text-primary">
                      Deskripsi / Cuplikan README
                    </p>
                    <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-[10px] border border-outline-variant/60 bg-surface-card p-3 font-body text-xs leading-relaxed text-on-surface-variant">
                      {reviewDraft.description.slice(0, 1200)}
                      {reviewDraft.description.length > 1200 ? "\n..." : ""}
                    </pre>
                  </div>
                </div>
              ) : loading ? (
                <div className="py-12 text-center font-code text-xs text-on-surface-variant">
                  Mengambil daftar repositori publik dari GitHub API...
                </div>
              ) : connected === false ? (
                <div className="space-y-3 rounded-[14px] border border-outline-variant bg-surface-low p-5 text-center">
                  <p className="font-heading text-sm font-bold text-primary">
                    Koneksi GitHub Belum Diatur
                  </p>
                  <p className="mx-auto max-w-md text-xs leading-relaxed text-on-surface-variant">
                    Tautkan username GitHub Anda di{" "}
                    <strong>Profil Admin Saya</strong>, isi URL GitHub di{" "}
                    <strong>Pengaturan Situs</strong>, atau tambahkan{" "}
                    <code className="font-code">GITHUB_API_TOKEN</code> di{" "}
                    <code className="font-code">.env</code> / Vercel.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <Link
                      href="/admin/profile"
                      className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-on-primary"
                    >
                      Atur di Profil Admin →
                    </Link>
                    <Link
                      href="/admin/settings"
                      className="rounded-[10px] border border-outline-variant bg-surface-card px-4 py-2 text-xs font-semibold text-on-surface"
                    >
                      Buka Pengaturan Situs
                    </Link>
                  </div>
                </div>
              ) : error ? (
                <div className="space-y-3 rounded-[14px] border border-red-500/40 bg-error-container p-4 text-xs text-on-error-container">
                  <p className="font-semibold">{error}</p>
                  <button
                    type="button"
                    onClick={() => void loadRepos()}
                    className="rounded-[8px] border border-current px-3 py-1 font-semibold"
                  >
                    Coba Lagi
                  </button>
                </div>
              ) : (
                /* ================= LANGKAH 1: PILIH 1 REPO ================= */
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari nama repo, deskripsi, atau bahasa..."
                      className="min-w-[200px] flex-1 rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-xs text-on-surface focus:border-secondary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void loadRepos()}
                      className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface hover:border-secondary"
                    >
                      ↻ Muat Ulang
                    </button>
                  </div>

                  {filteredRepos.length === 0 ? (
                    <div className="rounded-[14px] border border-outline-variant/70 bg-surface-low py-10 text-center text-xs text-on-surface-variant">
                      {repos.length === 0
                        ? "Semua repositori publik & aktif Anda sudah ada di daftar proyek CMS."
                        : "Tidak ada repositori yang cocok dengan pencarian."}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredRepos.map((repo) => {
                        const isFetching = loadingReviewRepo === repo.fullName;
                        return (
                          <div
                            key={repo.id}
                            className="flex flex-col justify-between gap-3 rounded-[14px] border border-outline-variant/80 bg-surface-low p-4 sm:flex-row sm:items-center"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-heading text-sm font-bold text-primary">
                                  {repo.name}
                                </p>
                                {repo.language ? (
                                  <span className="rounded-full bg-surface-card px-2 py-0.5 font-code text-[10px] font-semibold text-secondary">
                                    {repo.language}
                                  </span>
                                ) : null}
                                <span className="font-code text-[10.5px] text-on-surface-variant">
                                  ★ {repo.stargazersCount}
                                </span>
                              </div>
                              <p className="font-code text-[11px] text-on-surface-variant">
                                {repo.fullName} · diperbarui{" "}
                                {new Date(repo.updatedAt).toLocaleDateString(
                                  "id-ID"
                                )}
                              </p>
                              {repo.description ? (
                                <p className="line-clamp-2 text-xs text-on-surface-variant">
                                  {repo.description}
                                </p>
                              ) : null}
                            </div>

                            <button
                              type="button"
                              disabled={Boolean(loadingReviewRepo)}
                              onClick={() => void handleReviewRepo(repo.fullName)}
                              className="shrink-0 rounded-[10px] bg-primary px-3.5 py-2 text-xs font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-50"
                            >
                              {isFetching
                                ? "Memuat review..."
                                : "Review Data →"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer Aksi pada Langkah 2 (Review) */}
            {reviewDraft ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/70 bg-surface-low px-5 py-3.5">
                <button
                  type="button"
                  disabled={proceeding}
                  onClick={() => setReviewDraft(null)}
                  className="rounded-[10px] border border-outline-variant bg-surface-card px-3.5 py-2 text-xs font-semibold text-on-surface hover:border-secondary"
                >
                  ← Pilih Repo Lain
                </button>
                <button
                  type="button"
                  disabled={proceeding}
                  onClick={handleProceedToForm}
                  className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {proceeding
                    ? "Membuka formulir..."
                    : "Lanjut ke Formulir (Edit & Simpan) →"}
                </button>
              </div>
            ) : null}
          </div>
        </div>,
            document.body
          )
        : null}
    </>
  );
}
