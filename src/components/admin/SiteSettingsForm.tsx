"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Card } from "@/components/ui/Card";
import { ButtonLoadingContent } from "@/components/ui/SpinnerIcon";
import type { SiteSettingsInput } from "@/lib/cms/settings";

interface SiteSettingsFormProps {
  initialValues: SiteSettingsInput;
  maintenanceEnabled: boolean;
  maintenanceMessage: string;
  canManageMaintenance: boolean;
  googleRecaptchaActive: boolean;
  rateLimitMaxAttempts: number;
  rateLimitWindowSeconds: number;
}

export function SiteSettingsForm({
  initialValues,
  maintenanceEnabled: initialMaintenance,
  maintenanceMessage: initialMaintenanceMessage,
  canManageMaintenance,
  googleRecaptchaActive,
  rateLimitMaxAttempts,
  rateLimitWindowSeconds,
}: SiteSettingsFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<SiteSettingsInput>(initialValues);
  const [maintenanceEnabled, setMaintenanceEnabled] =
    useState(initialMaintenance);
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    initialMaintenanceMessage
  );
  const [togglingMaintenance, setTogglingMaintenance] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showSeoGuide, setShowSeoGuide] = useState(false);
  const [copiedSitemap, setCopiedSitemap] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function setField(key: keyof SiteSettingsInput, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleLogoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/media", { method: "POST", body: fd });
      const data = (await res.json()) as {
        ok?: boolean;
        media?: { url: string };
        error?: string;
      };
      if (!res.ok || !data.ok || !data.media) {
        setFeedback({ type: "error", text: data.error ?? "Gagal unggah logo." });
      } else {
        setField("logo_url", data.media.url);
        setFeedback({
          type: "success",
          text: "Logo berhasil diunggah. Klik Simpan untuk menerapkan.",
        });
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function saveMaintenanceState(nextEnabled: boolean, nextMessage: string) {
    if (!canManageMaintenance || togglingMaintenance) return;
    if (
      nextEnabled &&
      !maintenanceEnabled &&
      !window.confirm(
        "Aktifkan Mode Maintenance? Pengunjung publik akan diarahkan ke halaman maintenance, sedangkan panel /admin tetap dapat Anda akses."
      )
    ) {
      return;
    }

    setTogglingMaintenance(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/maintenance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: nextEnabled,
          message:
            nextMessage.trim() ||
            "Situs sedang dalam pemeliharaan terjadwal. Silakan kembali beberapa saat lagi.",
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal mengubah status maintenance.",
        });
      } else {
        setMaintenanceEnabled(nextEnabled);
        setFeedback({
          type: "success",
          text: nextEnabled
            ? "Mode Maintenance diaktifkan dan pesan disimpan."
            : "Status situs Publish Aktif dan pengaturan maintenance disimpan.",
        });
        router.refresh();
      }
    } finally {
      setTogglingMaintenance(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal menyimpan pengaturan.",
        });
      } else {
        setFeedback({
          type: "success",
          text: "Semua pengaturan berhasil disimpan.",
        });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const previewUrl = (form.site_url || "https://jawadev.vercel.app").replace(
    /\/+$/,
    ""
  );
  const previewTitle =
    form.seo_meta_title.trim() || form.site_name || "JawaDev";
  const previewDesc =
    form.seo_meta_description ||
    form.tagline ||
    "Portofolio pengembangan WebApp open-source JawaDev bersama Arya.";

  return (
    <form
      id="jawadev-settings-form"
      onSubmit={handleSubmit}
      className="mx-auto max-w-6xl space-y-6"
    >
      {feedback ? (
        <div
          role="status"
          className={`rounded-[14px] border px-4 py-3 text-xs font-semibold ${
            feedback.type === "success"
              ? "border-emerald-500/40 bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
              : "border-red-500/40 bg-error-container text-on-error-container"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {/* 1. IDENTITAS APLIKASI & INSTANSI + SOSIAL MEDIA (Stitch Layout) */}
      <Card className="space-y-6 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-primary">
              Identitas Website &amp; Instansi
            </h2>
            <p className="mt-0.5 text-xs text-on-surface-variant">
              Atur nama website, instansi pengelola, domain utama, dan logo
              yang tampil di publik maupun CMS.
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              maintenanceEnabled
                ? "bg-[var(--status-progress-bg)] text-[var(--status-progress)] dark:bg-amber-950/60 dark:text-amber-300"
                : "bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
            }`}
          >
            {maintenanceEnabled ? "Mode Maintenance" : "Publish Aktif"}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Kolom Kiri: Logo Aplikasi + Status Website Toggle */}
          <div className="space-y-3 lg:col-span-4">
            <div className="flex items-center gap-3.5 rounded-[14px] border border-outline-variant/80 bg-surface-low p-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-outline-variant bg-surface-card p-1.5">
                <Image
                  src={form.logo_url || "/images/brand/jawadev-logo.png"}
                  alt="Preview Logo Aplikasi"
                  width={44}
                  height={44}
                  className="h-11 w-11 object-contain"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-xs font-semibold text-on-surface">
                  Logo Website
                </p>
                <p className="font-code text-[10.5px] text-on-surface-variant">
                  Rekomendasi: 512 × 512 px (1:1)
                </p>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[9px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-[11px] font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary">
                  <span>{uploading ? "Mengunggah..." : "↑ Ganti Logo"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div
              id="maintenance"
              className="scroll-mt-24 space-y-2.5 rounded-[14px] border border-outline-variant/80 bg-surface-low p-3.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-on-surface">
                    Status Website &amp; Mode Maintenance
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    {maintenanceEnabled
                      ? "Publik diarahkan ke halaman /maintenance"
                      : "Publish Aktif — Situs dapat diakses publik"}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!maintenanceEnabled}
                  aria-label="Toggle status Publish Aktif"
                  disabled={!canManageMaintenance || togglingMaintenance}
                  onClick={() =>
                    void saveMaintenanceState(
                      !maintenanceEnabled,
                      maintenanceMessage
                    )
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    !maintenanceEnabled
                      ? "bg-[var(--status-release)]"
                      : "bg-outline-variant"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      !maintenanceEnabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              {canManageMaintenance ? (
                <div className="space-y-2 border-t border-outline-variant/60 pt-2.5">
                  <label
                    htmlFor="settings-maint-msg"
                    className="block text-[11px] font-semibold text-on-surface-variant"
                  >
                    Pesan Halaman Maintenance
                  </label>
                  <textarea
                    id="settings-maint-msg"
                    rows={2}
                    value={maintenanceMessage}
                    onChange={(e) => setMaintenanceMessage(e.target.value)}
                    placeholder="Pesan yang tampil saat Mode Maintenance aktif..."
                    className="w-full rounded-[9px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs text-on-surface focus:border-secondary focus:outline-none"
                  />
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <a
                      href="/maintenance"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-on-surface-variant hover:text-secondary"
                    >
                      Pratinjau /maintenance ↗
                    </a>
                    <button
                      type="button"
                      disabled={togglingMaintenance}
                      onClick={() =>
                        void saveMaintenanceState(
                          maintenanceEnabled,
                          maintenanceMessage
                        )
                      }
                      className="rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1 font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary disabled:opacity-50"
                    >
                      {togglingMaintenance ? "..." : "Simpan Pesan"}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Kolom Tengah & Kanan: Form Identitas */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                Nama Website *
              </label>
              <input
                type="text"
                required
                value={form.site_name}
                onChange={(e) => setField("site_name", e.target.value)}
                className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                Nama Instansi / Studio
              </label>
              <input
                type="text"
                value={form.studio_name}
                onChange={(e) => setField("studio_name", e.target.value)}
                className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                URL Situs Utama
              </label>
              <input
                type="url"
                value={form.site_url}
                onChange={(e) => setField("site_url", e.target.value)}
                placeholder="https://jawadev.vercel.app"
                className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                Email Kontak Resmi
              </label>
              <input
                type="email"
                value={form.contact_email}
                onChange={(e) => setField("contact_email", e.target.value)}
                placeholder="admin@jawadev.id"
                className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                No. WhatsApp
              </label>
              <input
                type="text"
                value={form.contact_whatsapp}
                onChange={(e) => setField("contact_whatsapp", e.target.value)}
                placeholder="+62 812-3456-7890"
                className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                Slogan / Tagline
              </label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setField("tagline", e.target.value)}
                placeholder="Solusi WebApp Open-Source Modern"
                className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Pintasan ke Kelola Halaman > Kontak & Sosial Media */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/60 pt-5">
          <div className="space-y-0.5">
            <h3 className="font-heading text-sm font-bold text-primary">
              Sosial Media &amp; Kanal Resmi
            </h3>
            <p className="text-xs text-on-surface-variant">
              Pengaturan 12 tautan sosial media &amp; model tampilannya kini
              dikelola terpusat di menu{" "}
              <strong>Kelola Halaman → Kontak &amp; Sosial Media</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/pages"
              className="rounded-[10px] border border-secondary/50 bg-primary-container/40 px-3.5 py-2 text-xs font-semibold text-secondary hover:border-secondary"
            >
              Atur Sosial Media di Kelola Halaman →
            </Link>
            <button
              type="submit"
              disabled={saving}
              aria-busy={saving || undefined}
              className="inline-flex items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card px-4 py-2 text-xs font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary disabled:opacity-60"
            >
              {saving ? (
                <ButtonLoadingContent label="Memproses..." />
              ) : (
                "✓ Simpan Identitas & Sosial Media"
              )}
            </button>
          </div>
        </div>
      </Card>

      {/* 2. SEO & PENGINDEKSAN GOOGLE (Stitch Layout + Live Preview) */}
      <Card className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-heading text-lg font-bold text-primary">
                SEO &amp; Pengindeksan Google
              </h2>
              <button
                type="button"
                onClick={() => setShowSeoGuide(true)}
                title="Panduan Pemasangan SEO & Indeks Google"
                aria-label="Buka panduan pemasangan SEO dan indeks Google"
                className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-outline-variant bg-surface-low text-[11px] font-bold text-on-surface-variant transition-colors hover:border-secondary hover:bg-secondary/10 hover:text-secondary"
              >
                i
              </button>
            </div>
            <p className="mt-0.5 text-xs text-on-surface-variant">
              Atur metadata pencarian, verifikasi Google Search Console, sitemap
              XML, dan kontrol indeks robot.
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              form.seo_allow_index === "true"
                ? "bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
                : "bg-[var(--status-progress-bg)] text-[var(--status-progress)] dark:bg-amber-950/60 dark:text-amber-300"
            }`}
          >
            {form.seo_allow_index === "true"
              ? "Terindeks Google"
              : "NoIndex Aktif"}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Form SEO Kiri */}
          <div className="space-y-4 lg:col-span-7">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label className="font-semibold text-on-surface">
                  Meta Title Default
                </label>
                <span className="font-code text-[11px] text-on-surface-variant">
                  {form.seo_meta_title.length} / 60 karakter
                </span>
              </div>
              <input
                type="text"
                maxLength={120}
                value={form.seo_meta_title}
                onChange={(e) => setField("seo_meta_title", e.target.value)}
                placeholder={form.site_name || "JawaDev"}
                className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label className="font-semibold text-on-surface">
                  Meta Description
                </label>
                <span className="font-code text-[11px] text-on-surface-variant">
                  {form.seo_meta_description.length} / 160 karakter
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={300}
                value={form.seo_meta_description}
                onChange={(e) =>
                  setField("seo_meta_description", e.target.value)
                }
                placeholder="Portofolio resmi JawaDev oleh Arya. Pengembangan WebApp produksi, panduan pemula, dan artikel teknis."
                className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-on-surface">
                  Kata Kunci Utama (Keywords)
                </label>
                <input
                  type="text"
                  value={form.seo_keywords}
                  onChange={(e) => setField("seo_keywords", e.target.value)}
                  placeholder="webapp indonesia, jawadev, nextjs, open-source"
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs text-on-surface focus:border-secondary focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-on-surface">
                  Google Search Console Verification
                </label>
                <input
                  type="text"
                  value={form.seo_google_verification}
                  onChange={(e) =>
                    setField("seo_google_verification", e.target.value)
                  }
                  placeholder="google-site-verification=..."
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
              {(
                [
                  {
                    key: "seo_allow_index",
                    label: "Izinkan Indeks (index, follow)",
                  },
                  { key: "seo_enable_sitemap", label: "Sitemap XML Otomatis" },
                  {
                    key: "seo_enable_og",
                    label: "Open Graph & Twitter Card",
                  },
                  {
                    key: "seo_enable_jsonld",
                    label: "Skema JSON-LD (WebSite)",
                  },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.key}
                  className="flex cursor-pointer items-center gap-2 text-xs text-on-surface"
                >
                  <input
                    type="checkbox"
                    checked={form[opt.key] === "true"}
                    onChange={(e) =>
                      setField(opt.key, e.target.checked ? "true" : "false")
                    }
                    className="h-4 w-4 rounded border-outline-variant accent-secondary"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Pratinjau Google Pencarian Kanan */}
          <div className="space-y-3 lg:col-span-5">
            <div className="space-y-2 rounded-[14px] border border-outline-variant/80 bg-surface-low p-4">
              <p className="text-[11px] font-semibold text-on-surface-variant">
                Pratinjau Google Pencarian
              </p>
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-full border border-outline-variant bg-surface-card p-0.5 font-heading text-[11px] font-bold text-primary">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={form.logo_url || "/images/brand/jawadev-logo.png"}
                    alt={`Favicon ${form.site_name || "JawaDev"}`}
                    className="h-full w-full object-contain"
                  />
                </span>
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-xs font-semibold text-on-surface">
                    {form.site_name || "JawaDev"}
                  </p>
                  <p className="truncate font-code text-[10px] text-on-surface-variant">
                    {previewUrl}
                  </p>
                </div>
              </div>
              <p className="line-clamp-2 font-heading text-base font-semibold text-secondary">
                {previewTitle}
              </p>
              <p className="line-clamp-3 text-xs leading-relaxed text-on-surface-variant">
                {previewDesc}
              </p>
            </div>

            <div className="space-y-1.5 rounded-[14px] border border-outline-variant/80 bg-surface-low p-3.5">
              <p className="text-[11px] font-semibold text-on-surface">
                URL Sitemap XML
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={`${previewUrl}/sitemap.xml`}
                  className="min-w-0 flex-1 rounded-[9px] border border-outline-variant bg-surface-card px-2.5 py-1.5 font-code text-[11px] text-on-surface-variant"
                />
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-[9px] border border-outline-variant bg-surface-card px-3 py-1.5 text-[11px] font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary"
                >
                  Buka ↗
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-outline-variant/60 pt-4">
          <button
            type="submit"
            disabled={saving}
            aria-busy={saving || undefined}
            className="inline-flex items-center justify-center rounded-[12px] bg-primary px-5 py-2.5 text-xs font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {saving ? (
              <ButtonLoadingContent label="Memproses..." />
            ) : (
              "✓ Simpan Pengaturan SEO"
            )}
          </button>
        </div>
      </Card>

      {/* 3. KEAMANAN LOGIN & ANTI-BOT */}
      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-heading text-lg font-bold text-primary">
              Keamanan Login &amp; Anti-Bot
            </h2>
            <p className="mt-0.5 text-xs text-on-surface-variant">
              Proteksi aktif pada terminal login /meadmin, rate limit, dan
              deteksi anomali meta login.
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-[var(--status-release-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300">
            Aktif
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-[14px] border border-outline-variant/80 bg-surface-low p-4 text-xs sm:grid-cols-3">
          <div>
            <p className="text-on-surface-variant">Mode Captcha</p>
            <p className="mt-0.5 font-code font-semibold text-primary">
              {googleRecaptchaActive
                ? "Google reCAPTCHA"
                : "Captcha Manual (HMAC)"}
            </p>
          </div>
          <div>
            <p className="text-on-surface-variant">Batas Gagal (Rate Limit)</p>
            <p className="mt-0.5 font-code font-semibold text-primary">
              {rateLimitMaxAttempts}x / {rateLimitWindowSeconds} detik
            </p>
          </div>
          <div>
            <p className="text-on-surface-variant">
              Analisa Meta &amp; Skor Risiko
            </p>
            <p className="mt-0.5 font-code font-semibold text-[var(--status-release)]">
              Aktif (AuditLog.metaJson)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/60 pt-4">
          <p className="text-[11px] text-on-surface-variant">
            Kunci Google reCAPTCHA (
            <code className="font-code">NEXT_PUBLIC_RECAPTCHA_SITE_KEY</code>{" "}
            &amp; <code className="font-code">RECAPTCHA_SECRET_KEY</code>)
            dikelola di Environment Variables Vercel /{" "}
            <code className="font-code">.env</code>.
          </p>
          <Link
            href="/admin/logs?category=auth"
            className="shrink-0 rounded-[10px] border border-outline-variant bg-surface-card px-3.5 py-2 text-xs font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary"
          >
            Lihat Log Deteksi Login →
          </Link>
        </div>
      </Card>

      {showSeoGuide && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="seo-guide-title"
              onClick={() => setShowSeoGuide(false)}
              className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[18px] border border-outline-variant bg-surface-card shadow-2xl"
              >
                <div className="flex items-center justify-between gap-3 border-b border-outline-variant/70 px-5 py-4">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-secondary/15 text-xs font-bold text-secondary">
                      i
                    </span>
                    <div>
                      <h3
                        id="seo-guide-title"
                        className="font-heading text-base font-bold text-primary"
                      >
                        Panduan Pemasangan SEO &amp; Indeks Google
                      </h3>
                      <p className="text-[11px] text-on-surface-variant">
                        Langkah menghubungkan website ke Google Search Console
                        dan mengaktifkan pengindeksan otomatis.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSeoGuide(false)}
                    aria-label="Tutup panduan SEO"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-low text-sm font-semibold text-on-surface-variant hover:border-secondary hover:text-primary"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-4 overflow-y-auto px-5 py-4 text-xs leading-relaxed text-on-surface">
                  {/* Langkah 1 */}
                  <div className="space-y-1.5 rounded-[12px] border border-outline-variant/70 bg-surface-low p-3.5">
                    <p className="font-heading text-sm font-bold text-primary">
                      1. Lengkapi Identitas &amp; Metadata SEO
                    </p>
                    <ul className="list-disc space-y-1 pl-4 text-on-surface-variant">
                      <li>
                        Pastikan <strong>URL Situs Utama</strong> pada kartu{" "}
                        <em>Identitas Situs</em> sudah diisi domain produksi
                        Anda (contoh:{" "}
                        <code className="font-code text-on-surface">
                          https://domain-anda.com
                        </code>
                        , bukan localhost / URL tunnel sementara).
                      </li>
                      <li>
                        Isi <strong>Meta Title Default</strong> (ideal 50–60
                        karakter), <strong>Meta Description</strong> (ideal
                        120–160 karakter), dan <strong>Kata Kunci Utama</strong>{" "}
                        dipisahkan koma.
                      </li>
                      <li>
                        Pastikan 4 opsi dicentang:{" "}
                        <strong>Izinkan Indeks (index, follow)</strong>,{" "}
                        <strong>Sitemap XML Otomatis</strong>,{" "}
                        <strong>Open Graph &amp; Twitter Card</strong>, dan{" "}
                        <strong>Skema JSON-LD (WebSite)</strong>.
                      </li>
                    </ul>
                  </div>

                  {/* Langkah 2 */}
                  <div className="space-y-1.5 rounded-[12px] border border-outline-variant/70 bg-surface-low p-3.5">
                    <p className="font-heading text-sm font-bold text-primary">
                      2. Verifikasi di Google Search Console (Tag HTML)
                    </p>
                    <ol className="list-decimal space-y-1 pl-4 text-on-surface-variant">
                      <li>
                        Buka{" "}
                        <a
                          href="https://search.google.com/search-console"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-secondary underline"
                        >
                          Google Search Console ↗
                        </a>
                        , klik <strong>Tambahkan Properti</strong>, lalu pilih{" "}
                        <strong>Awalan URL (URL prefix)</strong> dan masukkan
                        URL situs Anda lengkap dengan{" "}
                        <code className="font-code text-on-surface">
                          https://
                        </code>
                        .
                      </li>
                      <li>
                        Pada metode verifikasi, pilih{" "}
                        <strong>Tag HTML (HTML tag)</strong>. Google akan
                        menampilkan baris:
                        <pre className="mt-1 overflow-x-auto rounded-[8px] border border-outline-variant/70 bg-surface-card p-2 font-code text-[11px] text-on-surface">
                          {`<meta name="google-site-verification" content="KODE_VERIFIKASI_ANDA" />`}
                        </pre>
                      </li>
                      <li>
                        Salin <strong>isi nilai content-nya saja</strong>{" "}
                        (contoh:{" "}
                        <code className="font-code text-on-surface">
                          KODE_VERIFIKASI_ANDA
                        </code>
                        ), tempel ke kolom{" "}
                        <strong>Google Search Console Verification</strong>,
                        lalu klik <strong>✓ Simpan Pengaturan SEO</strong>.
                      </li>
                      <li>
                        Kembali ke Google Search Console lalu klik{" "}
                        <strong>Verifikasi (Verify)</strong>.
                      </li>
                    </ol>
                  </div>

                  {/* Langkah 3 */}
                  <div className="space-y-2 rounded-[12px] border border-outline-variant/70 bg-surface-low p-3.5">
                    <p className="font-heading text-sm font-bold text-primary">
                      3. Kirim Sitemap XML &amp; Cek robots.txt
                    </p>
                    <ol className="list-decimal space-y-1 pl-4 text-on-surface-variant">
                      <li>
                        Di Google Search Console, buka menu{" "}
                        <strong>Peta Situs (Sitemaps)</strong>.
                      </li>
                      <li>
                        Masukkan URL sitemap berikut lalu klik{" "}
                        <strong>Kirim (Submit)</strong>:
                      </li>
                    </ol>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <code className="flex-1 truncate rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1.5 font-code text-[11px] text-on-surface">
                        {previewUrl}/sitemap.xml
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard
                            ?.writeText(`${previewUrl}/sitemap.xml`)
                            .then(() => {
                              setCopiedSitemap(true);
                              setTimeout(() => setCopiedSitemap(false), 2000);
                            });
                        }}
                        className="shrink-0 rounded-[8px] border border-outline-variant bg-surface-card px-3 py-1.5 text-[11px] font-semibold text-on-surface hover:border-secondary hover:text-secondary"
                      >
                        {copiedSitemap ? "✓ Tersalin" : "Salin URL"}
                      </button>
                    </div>
                    <p className="text-[11px] text-on-surface-variant">
                      Anda juga dapat membuka{" "}
                      <a
                        href="/robots.txt"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-code text-secondary underline"
                      >
                        /robots.txt
                      </a>{" "}
                      untuk memastikan aturan{" "}
                      <code className="font-code">Allow: /</code> dan baris{" "}
                      <code className="font-code">Sitemap:</code> sudah aktif.
                    </p>
                  </div>

                  {/* Langkah 4 */}
                  <div className="space-y-1.5 rounded-[12px] border border-outline-variant/70 bg-surface-low p-3.5">
                    <p className="font-heading text-sm font-bold text-primary">
                      4. Minta Pengindeksan &amp; Verifikasi di Google
                    </p>
                    <ul className="list-disc space-y-1 pl-4 text-on-surface-variant">
                      <li>
                        Buka menu <strong>Inspeksi URL (URL Inspection)</strong>{" "}
                        di Search Console, masukkan URL beranda atau artikel/proyek
                        baru, lalu klik{" "}
                        <strong>Minta Pengindeksan (Request Indexing)</strong>.
                      </li>
                      <li>
                        Pastikan <strong>Mode Maintenance</strong> dalam kondisi{" "}
                        <strong>Nonaktif</strong> agar Googlebot tidak
                        terblokir.
                      </li>
                      <li>
                        Proses indeks Google biasanya memakan waktu beberapa jam
                        hingga beberapa hari. Cek hasilnya di Google dengan
                        pencarian:{" "}
                        <code className="font-code text-on-surface">
                          site:{previewUrl.replace(/^https?:\/\//, "")}
                        </code>
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="flex justify-end border-t border-outline-variant/70 bg-surface-low/60 px-5 py-3">
                  <button
                    type="button"
                    onClick={() => setShowSeoGuide(false)}
                    className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:opacity-90"
                  >
                    Mengerti
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </form>
  );
}
