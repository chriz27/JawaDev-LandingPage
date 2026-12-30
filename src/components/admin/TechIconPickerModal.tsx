"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import {
  TECH_ICON_OPTIONS,
  TechIconBadge,
  normalizeHexColor,
  resolveExternalIconUrl,
  type TechIconKey,
} from "@/components/public/tech-icons";

const COLOR_PRESETS = [
  { label: "Cobalt", hex: "#2563EB" },
  { label: "Emerald", hex: "#10B981" },
  { label: "Violet", hex: "#7C3AED" },
  { label: "Amber", hex: "#D97706" },
  { label: "Rose", hex: "#E11D48" },
  { label: "Sky", hex: "#0284C7" },
  { label: "Navy", hex: "#0F172A" },
];

interface CdnIconPreset {
  name: string;
  slug: string;
  category: "Frontend" | "Backend" | "AI" | "Cloud & DB" | "Tools";
}

const CDN_ICON_PRESETS: CdnIconPreset[] = [
  { name: "Next.js", slug: "nextdotjs", category: "Frontend" },
  { name: "React", slug: "react", category: "Frontend" },
  { name: "Tailwind CSS", slug: "tailwindcss", category: "Frontend" },
  { name: "TypeScript", slug: "typescript", category: "Frontend" },
  { name: "JavaScript", slug: "javascript", category: "Frontend" },
  { name: "Vue.js", slug: "vuedotjs", category: "Frontend" },
  { name: "Nuxt", slug: "nuxt", category: "Frontend" },
  { name: "Svelte", slug: "svelte", category: "Frontend" },
  { name: "Astro", slug: "astro", category: "Frontend" },
  { name: "Flutter", slug: "flutter", category: "Frontend" },
  { name: "HTML5", slug: "html5", category: "Frontend" },
  { name: "CSS3", slug: "css", category: "Frontend" },

  { name: "Node.js", slug: "nodedotjs", category: "Backend" },
  { name: "Bun", slug: "bun", category: "Backend" },
  { name: "Laravel", slug: "laravel", category: "Backend" },
  { name: "PHP", slug: "php", category: "Backend" },
  { name: "Python", slug: "python", category: "Backend" },
  { name: "Go", slug: "go", category: "Backend" },
  { name: "Rust", slug: "rust", category: "Backend" },
  { name: "Prisma", slug: "prisma", category: "Backend" },
  { name: "GraphQL", slug: "graphql", category: "Backend" },
  { name: "Express", slug: "express", category: "Backend" },

  { name: "Google Gemini", slug: "googlegemini", category: "AI" },
  { name: "OpenAI", slug: "openai", category: "AI" },
  { name: "Anthropic", slug: "anthropic", category: "AI" },
  { name: "Hugging Face", slug: "huggingface", category: "AI" },
  { name: "Ollama", slug: "ollama", category: "AI" },
  { name: "LangChain", slug: "langchain", category: "AI" },

  { name: "Vercel", slug: "vercel", category: "Cloud & DB" },
  { name: "Supabase", slug: "supabase", category: "Cloud & DB" },
  { name: "Firebase", slug: "firebase", category: "Cloud & DB" },
  { name: "PostgreSQL", slug: "postgresql", category: "Cloud & DB" },
  { name: "MySQL", slug: "mysql", category: "Cloud & DB" },
  { name: "MongoDB", slug: "mongodb", category: "Cloud & DB" },
  { name: "Redis", slug: "redis", category: "Cloud & DB" },
  { name: "Cloudflare", slug: "cloudflare", category: "Cloud & DB" },

  { name: "GitHub", slug: "github", category: "Tools" },
  { name: "Git", slug: "git", category: "Tools" },
  { name: "Docker", slug: "docker", category: "Tools" },
  { name: "Figma", slug: "figma", category: "Tools" },
  { name: "Linux", slug: "linux", category: "Tools" },
  { name: "Vite", slug: "vite", category: "Tools" },
];

const SVG_CDN_GUIDES = [
  {
    name: "Simple Icons CDN",
    desc: "3.000+ logo brand & teknologi (CC0). Ganti {slug} dengan nama brand.",
    sampleUrl: "https://cdn.simpleicons.org/nextdotjs",
    catalogUrl: "https://simpleicons.org",
  },
  {
    name: "Iconify API",
    desc: "200.000+ ikon UI light (Lucide, Tabler, Heroicons) & logo full-color.",
    sampleUrl: "https://api.iconify.design/lucide/rocket.svg?color=%232563EB",
    catalogUrl: "https://icon-sets.iconify.design",
  },
  {
    name: "Devicon (jsDelivr)",
    desc: "Logo teknologi & programming versi berwarna penuh (MIT).",
    sampleUrl:
      "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg",
    catalogUrl: "https://devicon.dev",
  },
  {
    name: "Lucide Icons (jsDelivr)",
    desc: "Ikon UI garis tipis / light minimalis (ISC).",
    sampleUrl:
      "https://cdn.jsdelivr.net/npm/lucide-static@latest/icons/sparkles.svg",
    catalogUrl: "https://lucide.dev/icons",
  },
  {
    name: "Heroicons (jsDelivr)",
    desc: "Ikon outline resmi dari tim Tailwind CSS (MIT).",
    sampleUrl:
      "https://cdn.jsdelivr.net/npm/heroicons@2/24/outline/bolt.svg",
    catalogUrl: "https://heroicons.com",
  },
];

interface TechIconPickerModalProps {
  open: boolean;
  cardName: string;
  currentIconKey: TechIconKey;
  currentIconUrl?: string;
  currentIconColor?: string;
  onClose: () => void;
  onSelect: (selection: {
    iconKey: TechIconKey;
    iconUrl?: string;
    iconColor?: string;
  }) => void;
}

export function TechIconPickerModal({
  open,
  cardName,
  currentIconKey,
  currentIconUrl,
  currentIconColor,
  onClose,
  onSelect,
}: TechIconPickerModalProps) {
  const [tab, setTab] = useState<"cdn" | "upload" | "builtin">(
    currentIconUrl?.startsWith("https://cdn.simpleicons.org/")
      ? "cdn"
      : currentIconUrl
        ? "upload"
        : "cdn"
  );
  const [search, setSearch] = useState("");
  const [customSlugOrUrl, setCustomSlugOrUrl] = useState(
    currentIconUrl ?? ""
  );
  const [colorHex, setColorHex] = useState(currentIconColor ?? "");
  const [showUrlGuide, setShowUrlGuide] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const resolvedColor = normalizeHexColor(colorHex);

  const filteredPresets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return CDN_ICON_PRESETS;
    return CDN_ICON_PRESETS.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [search]);

  if (!open) return null;

  function resolveCdnUrl(input: string): string {
    return resolveExternalIconUrl(input, resolvedColor);
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/media", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        url?: string;
        media?: { url?: string };
        error?: string;
      };
      const uploadedUrl = data.media?.url ?? data.url;
      if (!res.ok || !data.ok || !uploadedUrl) {
        setUploadError(data.error ?? "Gagal mengunggah ikon.");
      } else {
        setCustomSlugOrUrl(uploadedUrl);
        onSelect({
          iconKey: currentIconKey,
          iconUrl: uploadedUrl,
          iconColor: resolvedColor,
        });
        onClose();
      }
    } catch {
      setUploadError("Terjadi kesalahan jaringan saat mengunggah ikon.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  const resolvedCustomPreview = resolveCdnUrl(customSlugOrUrl);
  const safeUploadPreviewUrl =
    resolvedCustomPreview &&
    (resolvedCustomPreview.startsWith("https://") ||
      resolvedCustomPreview.startsWith("http://") ||
      resolvedCustomPreview.startsWith("/"))
      ? resolvedCustomPreview
      : currentIconUrl &&
          (currentIconUrl.startsWith("https://") ||
            currentIconUrl.startsWith("http://") ||
            currentIconUrl.startsWith("/"))
        ? currentIconUrl
        : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Pilih ikon untuk ${cardName}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[20px] border border-outline-variant bg-surface-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant/70 px-5 py-4">
          <div className="min-w-0">
            <h3 className="font-heading text-base font-bold text-primary">
              Pilih Ikon — {cardName || "Kartu Teknologi"}
            </h3>
            <p className="text-xs text-on-surface-variant">
              Pilih dari CDN SVG eksternal (Simple Icons), unggah logo sendiri,
              atau pakai ikon bawaan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup popup pilih ikon"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant text-xs font-semibold text-on-surface-variant hover:border-secondary hover:text-primary"
          >
            ✕
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-outline-variant/70 bg-surface-low px-5 py-2.5">
          {(
            [
              { id: "cdn", label: "CDN SVG Eksternal" },
              { id: "upload", label: "Upload / URL Sendiri" },
              { id: "builtin", label: "Ikon Bawaan (Offline)" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-[10px] px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === item.id
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:bg-surface-card hover:text-primary"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Bar Warna Ikon (Color Picker + Kode Hex) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-outline-variant/70 bg-surface-card px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-on-surface-variant">
              Warna Ikon:
            </span>
            <input
              type="color"
              value={resolvedColor ?? "#2563EB"}
              onChange={(e) => setColorHex(e.target.value.toUpperCase())}
              title="Pilih warna ikon"
              className="h-7 w-7 cursor-pointer rounded-[6px] border border-outline-variant bg-transparent p-0.5"
            />
            <input
              type="text"
              value={colorHex}
              onChange={(e) => setColorHex(e.target.value)}
              placeholder="#2563EB"
              maxLength={7}
              className="w-24 rounded-[8px] border border-outline-variant bg-surface-low px-2 py-1 font-code text-xs uppercase focus:border-secondary focus:outline-none"
            />
            {colorHex ? (
              <button
                type="button"
                onClick={() => setColorHex("")}
                className="rounded-[7px] border border-outline-variant px-2 py-1 text-[10.5px] font-semibold text-on-surface-variant hover:border-secondary hover:text-primary"
              >
                Reset
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            {COLOR_PRESETS.map((preset) => (
              <button
                key={preset.hex}
                type="button"
                title={`${preset.label} (${preset.hex})`}
                onClick={() => setColorHex(preset.hex)}
                style={{ backgroundColor: preset.hex }}
                className={`h-5 w-5 rounded-full border transition-transform hover:scale-110 ${
                  resolvedColor === preset.hex
                    ? "border-primary ring-2 ring-secondary/50"
                    : "border-white/70"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === "cdn" ? (
            <div className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari ikon brand (mis: react, laravel, gemini, docker, python)..."
                  className="min-w-0 flex-1 rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-xs focus:border-secondary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
                {filteredPresets.map((preset) => {
                  const baseUrl = `https://cdn.simpleicons.org/${preset.slug}`;
                  const previewUrl = resolvedColor
                    ? `${baseUrl}/${resolvedColor.slice(1)}`
                    : baseUrl;
                  const isSelected = Boolean(
                    currentIconUrl &&
                      currentIconUrl.startsWith(baseUrl)
                  );
                  return (
                    <button
                      key={preset.slug}
                      type="button"
                      onClick={() => {
                        onSelect({
                          iconKey: currentIconKey,
                          iconUrl: baseUrl,
                          iconColor: resolvedColor,
                        });
                        onClose();
                      }}
                      className={`flex flex-col items-center gap-2 rounded-[12px] border p-3 text-center transition-colors ${
                        isSelected
                          ? "border-secondary bg-primary-container/50"
                          : "border-outline-variant/80 bg-surface-low/60 hover:border-secondary"
                      }`}
                    >
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-outline-variant/70 bg-surface-card">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={previewUrl}
                          alt={preset.name}
                          loading="lazy"
                          className="h-5 w-5 object-contain"
                        />
                      </span>
                      <span className="line-clamp-1 text-[11px] font-semibold text-on-surface">
                        {preset.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {filteredPresets.length === 0 ? (
                <div className="rounded-[12px] border border-dashed border-outline-variant p-4 text-center text-xs text-on-surface-variant">
                  Tidak ada preset bernama &quot;{search}&quot;. Anda bisa
                  langsung ketik slug Simple Icons di kolom bawah (mis:{" "}
                  <code className="font-code">
                    {search.toLowerCase().replace(/[^a-z0-9]/g, "") || "kotlin"}
                  </code>
                  ).
                </div>
              ) : null}

              {/* Input slug Simple Icons kustom */}
              <div className="space-y-2 rounded-[12px] border border-outline-variant/70 bg-surface-low p-3.5">
                <p className="text-xs font-semibold text-primary">
                  Atau ketik slug Simple Icons / URL SVG CDN lain:
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <TechIconBadge
                    iconKey={currentIconKey}
                    iconUrl={resolvedCustomPreview || undefined}
                    iconColor={resolvedColor}
                    size="sm"
                  />
                  <input
                    type="text"
                    value={customSlugOrUrl}
                    onChange={(e) => setCustomSlugOrUrl(e.target.value)}
                    placeholder="Contoh: kotlin atau https://cdn.simpleicons.org/kotlin/ffffff"
                    className="min-w-0 flex-1 rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-code text-xs focus:border-secondary focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!resolvedCustomPreview}
                    onClick={() => {
                      if (!resolvedCustomPreview) return;
                      onSelect({
                        iconKey: currentIconKey,
                        iconUrl: resolvedCustomPreview,
                        iconColor: resolvedColor,
                      });
                      onClose();
                    }}
                    className="rounded-[10px] bg-primary px-3.5 py-1.5 text-xs font-semibold text-on-primary hover:opacity-90 disabled:opacity-40"
                  >
                    Pakai Ikon
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {tab === "upload" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-4 rounded-[14px] border border-outline-variant/80 bg-surface-low p-4">
                <TechIconBadge
                  iconKey={currentIconKey}
                  iconUrl={safeUploadPreviewUrl}
                  iconColor={resolvedColor}
                  size="lg"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-xs font-bold text-primary">
                    Unggah Logo / Ikon Sendiri
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    Rekomendasi{" "}
                    <strong className="font-code text-on-surface">
                      128 × 128 px (1:1)
                    </strong>{" "}
                    · Format JPG, PNG, atau WebP (maks. 2 MB).
                  </p>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 py-2 text-xs font-semibold text-on-primary hover:opacity-90">
                    <span>
                      {uploading ? "Mengunggah..." : "↑ Pilih File Gambar"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploading}
                      onChange={(e) => void handleFileUpload(e)}
                      className="hidden"
                    />
                  </label>
                  {uploadError ? (
                    <p className="text-xs font-medium text-red-600 dark:text-red-400">
                      {uploadError}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <label className="block text-xs font-semibold">
                    Atau tempel URL Gambar / SVG Eksternal
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowUrlGuide((prev) => !prev)}
                    aria-expanded={showUrlGuide}
                    aria-label="Panduan & rekomendasi link CDN SVG gratis"
                    title="Lihat panduan & rekomendasi CDN SVG gratis"
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-bold transition-colors ${
                      showUrlGuide
                        ? "border-secondary bg-secondary text-on-secondary"
                        : "border-outline-variant bg-surface-low text-on-surface-variant hover:border-secondary hover:text-secondary"
                    }`}
                  >
                    i
                  </button>
                </div>

                {showUrlGuide ? (
                  <div className="space-y-2.5 rounded-[12px] border border-secondary/35 bg-primary-container/25 p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-primary">
                        Panduan &amp; Rekomendasi CDN SVG Gratis
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowUrlGuide(false)}
                        className="text-[11px] font-semibold text-on-surface-variant hover:text-primary"
                      >
                        Tutup
                      </button>
                    </div>
                    <p className="text-[11px] text-on-surface-variant">
                      Anda bisa menempelkan URL{" "}
                      <code className="font-code">.svg/.png</code>, link halaman
                      katalog <strong>Iconify / Lucide</strong>, link file{" "}
                      <strong>GitHub</strong>, atau shorthand seperti{" "}
                      <code className="font-code">lucide:rocket</code> — sistem
                      otomatis mengonversi dan menyuntikkan warna hex pilihan
                      Anda.
                    </p>
                    <div className="space-y-2">
                      {SVG_CDN_GUIDES.map((guide) => (
                        <div
                          key={guide.name}
                          className="flex flex-col gap-1.5 rounded-[10px] border border-outline-variant/70 bg-surface-card p-2.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-primary">
                                {guide.name}
                              </span>
                              <a
                                href={guide.catalogUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[10.5px] font-semibold text-secondary hover:underline"
                              >
                                Cari Ikon ↗
                              </a>
                            </div>
                            <p className="text-[11px] text-on-surface-variant">
                              {guide.desc}
                            </p>
                            <p className="truncate font-code text-[10px] text-on-surface-variant/85">
                              {guide.sampleUrl}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setCustomSlugOrUrl(guide.sampleUrl)}
                            className="shrink-0 rounded-[8px] border border-outline-variant bg-surface-low px-2.5 py-1 text-[11px] font-semibold text-primary hover:border-secondary hover:text-secondary"
                          >
                            Isi Contoh
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customSlugOrUrl}
                    onChange={(e) => setCustomSlugOrUrl(e.target.value)}
                    placeholder="https://... atau /uploads/..."
                    className="min-w-0 flex-1 rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs focus:border-secondary focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!resolvedCustomPreview}
                    onClick={() => {
                      if (!resolvedCustomPreview) return;
                      onSelect({
                        iconKey: currentIconKey,
                        iconUrl: resolvedCustomPreview,
                        iconColor: resolvedColor,
                      });
                      onClose();
                    }}
                    className="shrink-0 rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:opacity-90 disabled:opacity-40"
                  >
                    Pakai URL
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {tab === "builtin" ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
              {TECH_ICON_OPTIONS.map((opt) => {
                const isSelected = !currentIconUrl && currentIconKey === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      onSelect({
                        iconKey: opt.key,
                        iconUrl: undefined,
                        iconColor: resolvedColor,
                      });
                      onClose();
                    }}
                    className={`flex flex-col items-center gap-2 rounded-[12px] border p-3 text-center transition-colors ${
                      isSelected
                        ? "border-secondary bg-primary-container/50"
                        : "border-outline-variant/80 bg-surface-low/60 hover:border-secondary"
                    }`}
                  >
                    <TechIconBadge
                      iconKey={opt.key}
                      iconColor={resolvedColor}
                      size="sm"
                    />
                    <span className="text-[11px] font-semibold text-on-surface">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
