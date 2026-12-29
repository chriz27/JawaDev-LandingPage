"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Card } from "@/components/ui/Card";
import { ButtonLoadingContent } from "@/components/ui/SpinnerIcon";

export interface BackupHistoryItem {
  id: string;
  action: string;
  details: string;
  createdAt: string;
}

interface FullBackupRestoreCardProps {
  isSuperadmin: boolean;
  dbSummary: {
    projects: number;
    articles: number;
    pages: number;
    settings: number;
    admins: number;
    analytics: number;
  };
  recentBackups: BackupHistoryItem[];
}

interface ParsedBackupPreview {
  fileName: string;
  sizeKb: number;
  rawText: string;
  exportedAt: string;
  exportedBy: string;
  checksumShort: string;
  counts: Record<string, number>;
}

export function FullBackupRestoreCard({
  isSuperadmin,
  dbSummary,
  recentBackups,
}: FullBackupRestoreCardProps) {
  const router = useRouter();
  const [preview, setPreview] = useState<ParsedBackupPreview | null>(null);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [resetModalMode, setResetModalMode] = useState<
    "settings_only" | "full_wipe" | null
  >(null);
  const [resetPassword, setResetPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSelectFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setFeedback(null);
    setConfirmChecked(false);
    setPreview(null);

    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".json")) {
      setFeedback({
        type: "error",
        text: "Pilih berkas Full Backup berformat .json.",
      });
      e.target.value = "";
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setFeedback({
        type: "error",
        text: "Ukuran berkas melebihi batas 15 MB.",
      });
      e.target.value = "";
      return;
    }

    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText) as {
        schemaVersion?: number;
        backupType?: string;
        exportedAt?: string;
        exportedBy?: string;
        integrity?: { checksum?: string };
        counts?: Record<string, number>;
      };

      if (
        parsed.schemaVersion !== 2 ||
        parsed.backupType !== "full" ||
        !parsed.integrity?.checksum
      ) {
        setFeedback({
          type: "error",
          text: "Berkas JSON ini bukan format Full Backup JawaDev v2 yang valid.",
        });
        e.target.value = "";
        return;
      }

      setPreview({
        fileName: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        rawText,
        exportedAt: parsed.exportedAt ?? "-",
        exportedBy: parsed.exportedBy ?? "-",
        checksumShort: parsed.integrity.checksum.slice(0, 16),
        counts: parsed.counts ?? {},
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Gagal membaca berkas JSON. Pastikan file tidak rusak.",
      });
    } finally {
      e.target.value = "";
    }
  }

  async function handleExecuteRestore() {
    if (!preview || !confirmChecked || !isSuperadmin || restoring) return;
    setRestoring(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/settings/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: preview.rawText,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        exportedAt?: string;
      };

      if (!res.ok || !data.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Full Restore gagal dijalankan.",
        });
      } else {
        setFeedback({
          type: "success",
          text: `Full Restore berhasil! Database dipulihkan ke snapshot ${data.exportedAt}.`,
        });
        setPreview(null);
        setConfirmChecked(false);
        router.refresh();
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Gagal terhubung ke server saat menjalankan Full Restore.",
      });
    } finally {
      setRestoring(false);
    }
  }

  function openResetModal(mode: "settings_only" | "full_wipe") {
    if (!isSuperadmin) return;
    setResetModalMode(mode);
    setResetPassword("");
    setShowResetPassword(false);
    setResetConfirmText("");
    setResetError(null);
  }

  function closeResetModal() {
    if (resetting) return;
    setResetModalMode(null);
    setResetPassword("");
    setResetConfirmText("");
    setResetError(null);
  }

  async function handleExecuteReset(e: FormEvent) {
    e.preventDefault();
    if (!isSuperadmin || !resetModalMode || resetting) return;

    setResetting(true);
    setResetError(null);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/settings/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: resetModalMode,
          password: resetPassword,
          confirmationText: resetConfirmText,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setResetError(data.error ?? "Gagal menjalankan perintah reset.");
      } else {
        setResetModalMode(null);
        setResetPassword("");
        setResetConfirmText("");
        setFeedback({
          type: "success",
          text:
            data.message ??
            "Reset database berhasil dijalankan dan dipulihkan ke default.",
        });
        router.refresh();
      }
    } catch {
      setResetError("Gagal terhubung ke server saat memproses reset.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <Card className="mx-auto max-w-6xl space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-heading text-lg font-bold text-primary">
              Full Backup &amp; Restore Data
            </h2>
            <span className="rounded-full bg-primary-container px-2.5 py-0.5 font-code text-[11px] font-semibold text-secondary">
              PostgreSQL · SHA-256
            </span>
          </div>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            Cadangkan seluruh 15 tabel CMS (RBAC, Admin, Pengaturan, Halaman,
            Proyek, Artikel, Media, Analitik, dan Audit Log) atau pulihkan
            database secara atomik dari berkas Full Backup.
          </p>
        </div>

        {isSuperadmin ? (
          <a
            href="/api/admin/settings/backup"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[12px] bg-primary px-4 text-xs font-semibold text-on-primary transition-opacity hover:opacity-90"
          >
            <span>↓ Buat Full Backup Sekarang</span>
          </a>
        ) : (
          <span className="rounded-full border border-outline-variant bg-surface-low px-3 py-1 text-[11px] font-semibold text-on-surface-variant">
            Khusus Superadmin
          </span>
        )}
      </div>

      {feedback ? (
        <div
          role="status"
          className={`rounded-[12px] border px-4 py-3 text-xs font-semibold ${
            feedback.type === "success"
              ? "border-emerald-500/40 bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
              : "border-red-500/40 bg-error-container text-on-error-container"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Kiri: Ringkasan Database + Riwayat Backup/Restore Terakhir */}
        <div className="space-y-4 lg:col-span-7">
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
            {[
              { label: "Proyek", value: dbSummary.projects },
              { label: "Artikel", value: dbSummary.articles },
              { label: "Halaman", value: dbSummary.pages },
              { label: "Setting", value: dbSummary.settings },
              { label: "Admin", value: dbSummary.admins },
              { label: "Analitik", value: dbSummary.analytics },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-[12px] border border-outline-variant/70 bg-surface-low px-3 py-2.5 text-center"
              >
                <p className="font-heading text-base font-bold text-primary">
                  {item.value.toLocaleString("id-ID")}
                </p>
                <p className="text-[10.5px] text-on-surface-variant">
                  {item.label}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-on-surface">
              Riwayat Backup &amp; Restore Terakhir
            </p>
            {recentBackups.length === 0 ? (
              <div className="rounded-[12px] border border-outline-variant/70 bg-surface-low px-4 py-4 text-xs text-on-surface-variant">
                Belum ada riwayat Full Backup atau Restore tercatat.
              </div>
            ) : (
              <div className="space-y-2">
                {recentBackups.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-[12px] border border-outline-variant/70 bg-surface-low px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-code text-[11px] font-semibold text-primary">
                        {item.action === "cms_full_restore_executed"
                          ? "FULL RESTORE"
                          : "FULL BACKUP"}
                      </p>
                      <p className="mt-0.5 break-words text-[11px] text-on-surface-variant">
                        {item.details}
                      </p>
                    </div>
                    <span className="shrink-0 font-code text-[10.5px] text-on-surface-variant">
                      {item.createdAt}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Kanan: Restore dari Berkas (Stitch Style) */}
        <div className="flex flex-col justify-between space-y-3 rounded-[14px] border border-outline-variant/80 bg-surface-low p-4 lg:col-span-5">
          <div className="space-y-3">
            <div>
              <p className="text-xs font-bold text-primary">
                Restore dari Berkas
              </p>
              <p className="mt-0.5 text-[11px] text-on-surface-variant">
                Pilih berkas <code className="font-code">.json</code> hasil
                Full Backup untuk memverifikasi checksum SHA-256 dan memulihkan
                seluruh database secara atomik.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label
                className={`inline-flex items-center gap-1.5 rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface transition-colors ${
                  isSuperadmin
                    ? "cursor-pointer hover:border-secondary hover:text-secondary"
                    : "cursor-not-allowed opacity-50"
                }`}
              >
                <span>Pilih Berkas .json</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  disabled={!isSuperadmin || restoring}
                  onChange={handleSelectFile}
                  className="hidden"
                />
              </label>
              <span className="truncate font-code text-[11px] text-on-surface-variant">
                {preview
                  ? `${preview.fileName} (${preview.sizeKb} KB)`
                  : "Belum ada berkas"}
              </span>
            </div>

            {preview ? (
              <div className="space-y-2 rounded-[10px] border border-outline-variant/70 bg-surface-card p-3 font-code text-[11px]">
                <p className="text-on-surface">
                  <span className="text-on-surface-variant">Tanggal:</span>{" "}
                  {preview.exportedAt}
                </p>
                <p className="text-on-surface">
                  <span className="text-on-surface-variant">Oleh:</span> @
                  {preview.exportedBy}
                </p>
                <p className="text-on-surface">
                  <span className="text-on-surface-variant">SHA-256:</span>{" "}
                  {preview.checksumShort}...
                </p>
                <p className="text-on-surface-variant">
                  Isi: {preview.counts.projects ?? 0} proyek ·{" "}
                  {preview.counts.articles ?? 0} artikel ·{" "}
                  {preview.counts.pages ?? 0} halaman ·{" "}
                  {preview.counts.siteSettings ?? 0} setting ·{" "}
                  {preview.counts.adminUsers ?? 0} admin
                </p>

                <label className="mt-2 flex cursor-pointer items-start gap-2 pt-1 font-body text-[11.5px] text-on-surface">
                  <input
                    type="checkbox"
                    checked={confirmChecked}
                    onChange={(e) => setConfirmChecked(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 accent-secondary"
                  />
                  <span>
                    Saya paham Full Restore akan menimpa data konten &amp;
                    pengaturan saat ini (transaksi rollback otomatis jika gagal).
                  </span>
                </label>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            disabled={!isSuperadmin || !preview || !confirmChecked || restoring}
            onClick={() => void handleExecuteRestore()}
            className="inline-flex w-full items-center justify-center rounded-[10px] border border-[var(--status-progress)]/40 bg-[var(--status-progress-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--status-progress)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-amber-950/60 dark:text-amber-300"
          >
            {restoring ? (
              <ButtonLoadingContent label="Memproses..." />
            ) : (
              "↻ Jalankan Full Restore"
            )}
          </button>
        </div>
      </div>

      {/* Zona Berbahaya: Reset Setelan & Hapus Data Database (Khusus Superadmin) */}
      {isSuperadmin ? (
        <div className="rounded-[14px] border border-red-500/35 bg-red-500/[0.04] p-4 dark:bg-red-950/20">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-red-700 dark:text-red-300">
                  Reset Setelan &amp; Hapus Data Database
                </p>
                <span className="rounded-full bg-red-500/15 px-2 py-0.5 font-code text-[10px] font-semibold text-red-700 dark:text-red-300">
                  Khusus Superadmin · Verifikasi Password
                </span>
              </div>
              <p className="text-[11px] text-on-surface-variant">
                Gunakan fitur ini untuk mereset pengaturan ke default pabrik
                atau membersihkan seluruh data testing (proyek, artikel, media,
                analitik, dan log) sebelum publikasi global. Akun Superadmin
                aktif &amp; RBAC tetap dipertahankan.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openResetModal("settings_only")}
                className="rounded-[10px] border border-amber-500/45 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/20 dark:text-amber-300"
              >
                ↺ Reset Setelan
              </button>
              <button
                type="button"
                onClick={() => openResetModal("full_wipe")}
                className="rounded-[10px] border border-red-500/50 bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              >
                Hapus Data &amp; Reset Total
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {resetModalMode && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="superadmin-reset-title"
              onClick={closeResetModal}
              className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
            >
              <form
                onSubmit={handleExecuteReset}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg overflow-hidden rounded-[18px] border border-red-500/40 bg-surface-card shadow-2xl"
              >
                <div className="flex items-start justify-between gap-3 border-b border-outline-variant/70 bg-red-500/[0.06] px-5 py-4">
                  <div>
                    <h3
                      id="superadmin-reset-title"
                      className="font-heading text-base font-bold text-red-700 dark:text-red-300"
                    >
                      {resetModalMode === "full_wipe"
                        ? "Konfirmasi Hapus Data & Reset Total Database"
                        : "Konfirmasi Reset Setelan ke Default"}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-on-surface-variant">
                      Tindakan ini memerlukan verifikasi kata sandi Superadmin
                      dan tidak dapat dibatalkan tanpa berkas Full Backup.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeResetModal}
                    disabled={resetting}
                    aria-label="Tutup dialog konfirmasi"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card text-xs font-bold text-on-surface-variant hover:border-secondary"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-4 px-5 py-4 text-xs">
                  <div className="rounded-[12px] border border-outline-variant/70 bg-surface-low p-3 text-on-surface-variant">
                    {resetModalMode === "full_wipe" ? (
                      <ul className="list-disc space-y-1 pl-4">
                        <li>
                          <strong>Akan dihapus:</strong> seluruh proyek,
                          changelog, artikel, catatan media, analitik pengunjung,
                          log audit, riwayat login, section tambahan, dan
                          pengaturan saat ini.
                        </li>
                        <li>
                          <strong>Dipulihkan bersih:</strong> 4 kategori artikel
                          default, pengaturan situs standar, dan 9 section bawaan
                          landing page.
                        </li>
                        <li>
                          <strong>Tetap aman:</strong> akun Superadmin Anda,
                          role/RBAC, 2FA/SSO Anda, dan sesi login aktif ini.
                        </li>
                      </ul>
                    ) : (
                      <ul className="list-disc space-y-1 pl-4">
                        <li>
                          <strong>Akan direset:</strong> Pengaturan Situs, SEO,
                          Integrasi, Fraud Defense, Maintenance, dan susunan 9
                          section bawaan ke default pabrik.
                        </li>
                        <li>
                          <strong>Tetap aman:</strong> seluruh proyek, artikel,
                          akun admin, RBAC, dan 2FA/SSO tidak dihapus.
                        </li>
                      </ul>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="block font-semibold text-on-surface">
                      Ketik{" "}
                      <code className="rounded bg-surface-low px-1.5 py-0.5 font-code text-red-600 dark:text-red-300">
                        {resetModalMode === "full_wipe"
                          ? "HAPUS SEMUA DATA"
                          : "RESET"}
                      </code>{" "}
                      untuk konfirmasi:
                    </label>
                    <input
                      type="text"
                      required
                      value={resetConfirmText}
                      onChange={(e) => setResetConfirmText(e.target.value)}
                      placeholder={
                        resetModalMode === "full_wipe"
                          ? "HAPUS SEMUA DATA"
                          : "RESET"
                      }
                      className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-red-500 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-semibold text-on-surface">
                      Kata Sandi Superadmin *
                    </label>
                    <div className="relative">
                      <input
                        type={showResetPassword ? "text" : "password"}
                        required
                        autoComplete="current-password"
                        value={resetPassword}
                        onChange={(e) => setResetPassword(e.target.value)}
                        placeholder="Masukkan kata sandi akun Superadmin Anda"
                        className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 pr-14 text-xs text-on-surface focus:border-red-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-on-surface-variant hover:text-primary"
                      >
                        {showResetPassword ? "Sembunyi" : "Lihat"}
                      </button>
                    </div>
                  </div>

                  {resetError ? (
                    <p
                      role="alert"
                      className="rounded-[10px] border border-red-500/40 bg-error-container px-3 py-2 text-xs font-semibold text-on-error-container"
                    >
                      {resetError}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-outline-variant/70 bg-surface-low/60 px-5 py-3">
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={closeResetModal}
                    className="rounded-[10px] border border-outline-variant bg-surface-card px-4 py-2 text-xs font-semibold text-on-surface-variant hover:border-secondary disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={
                      resetting ||
                      !resetPassword ||
                      resetConfirmText.trim().toUpperCase() !==
                        (resetModalMode === "full_wipe"
                          ? "HAPUS SEMUA DATA"
                          : "RESET")
                    }
                    className="inline-flex items-center justify-center rounded-[10px] bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {resetting ? (
                      <ButtonLoadingContent label="Memproses..." />
                    ) : resetModalMode === "full_wipe" ? (
                      "Konfirmasi Hapus Semua Data"
                    ) : (
                      "Konfirmasi Reset Setelan"
                    )}
                  </button>
                </div>
              </form>
            </div>,
            document.body
          )
        : null}
    </Card>
  );
}
