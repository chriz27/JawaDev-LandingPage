"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Card } from "@/components/ui/Card";
import { ButtonLoadingContent } from "@/components/ui/SpinnerIcon";
import { ArticleBody } from "@/components/public/ArticleBody";
import { generateSafeSlug } from "@/lib/cms/slug";

export interface ArticleFormValues {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  contentRaw: string;
  categoryId: string;
  tagsText: string;
  thumbnailUrl: string;
  publishStatus: "draft" | "pending" | "schedule" | "publish";
  scheduledAt: string;
}

interface ArticleFormProps {
  mode: "create" | "edit";
  canPublish: boolean;
  categories: Array<{ id: string; name: string }>;
  initialValues?: ArticleFormValues;
}

export function ArticleForm({
  mode,
  canPublish,
  categories,
  initialValues,
}: ArticleFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<ArticleFormValues>(
    initialValues ?? {
      title: "",
      slug: "",
      excerpt: "",
      contentRaw: "## Pendahuluan\n\nTulis isi artikel teknis Anda di sini...",
      categoryId: categories[0]?.id ?? "",
      tagsText: "NextJS, Panduan",
      thumbnailUrl: "",
      publishStatus: "draft",
      scheduledAt: "",
    }
  );
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingInlineImg, setUploadingInlineImg] = useState(false);
  const [showImageGuide, setShowImageGuide] = useState(false);
  const contentTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  function insertMarkdownImageAtCursor(url: string, altText = "Keterangan gambar") {
    const snippet = `\n\n![${altText}](${url})\n\n`;
    const el = contentTextareaRef.current;
    const current = form.contentRaw;
    if (!el) {
      updateField("contentRaw", `${current}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const next = current.slice(0, start) + snippet + current.slice(end);
    updateField("contentRaw", next);
    requestAnimationFrame(() => {
      el.focus();
      const urlStart = start + 2 + altText.length + 2;
      el.setSelectionRange(urlStart, urlStart + url.length);
    });
  }

  async function handleInlineImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingInlineImg(true);
    setAiFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/media", { method: "POST", body: fd });
      const data = (await res.json()) as {
        ok?: boolean;
        url?: string;
        media?: { url?: string };
        error?: string;
      };
      const uploadedUrl = data.media?.url ?? data.url;
      if (!res.ok || !data.ok || !uploadedUrl) {
        setAiFeedback({
          field: "content",
          type: "error",
          text: data.error ?? "Gagal mengunggah foto ke isi artikel.",
        });
      } else {
        const cleanAlt = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
        insertMarkdownImageAtCursor(uploadedUrl, cleanAlt || "Ilustrasi artikel");
        setAiFeedback({
          field: "content",
          type: "success",
          text: "Foto berhasil diunggah dan disisipkan ke posisi kursor. Klik 'Pratinjau Aman' untuk melihat hasilnya.",
        });
      }
    } catch {
      setAiFeedback({
        field: "content",
        type: "error",
        text: "Gagal terhubung ke server saat mengunggah foto artikel.",
      });
    } finally {
      setUploadingInlineImg(false);
      e.target.value = "";
    }
  }
  const [aiGeneratingField, setAiGeneratingField] = useState<
    "excerpt" | "content" | null
  >(null);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [aiQuotaExhausted, setAiQuotaExhausted] = useState(false);
  const [aiQuotaReason, setAiQuotaReason] = useState("");
  const [aiFeedback, setAiFeedback] = useState<{
    field: "excerpt" | "content";
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/ai/generate", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            configured?: boolean;
            quotaExhausted?: boolean;
            reason?: string;
          } | null
        ) => {
          if (!active || !data) return;
          setAiConfigured(Boolean(data.configured));
          if (data.quotaExhausted) {
            setAiQuotaExhausted(true);
            setAiQuotaReason(
              data.reason ||
                "Kuota Gemini AI telah habis. Tombol AI dinonaktifkan sementara."
            );
          }
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty]);

  function updateField<K extends keyof ArticleFormValues>(
    key: K,
    value: ArticleFormValues[K]
  ) {
    setDirty(true);
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "title" && !slugTouched) {
        next.slug = generateSafeSlug(String(value), "artikel");
      }
      return next;
    });
  }

  async function openPreview() {
    setTab("preview");
    setPreviewLoading(true);
    try {
      const res = await fetch("/api/admin/preview/markdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown: form.contentRaw }),
      });
      const data = (await res.json()) as { html?: string };
      setPreviewHtml(data.html ?? "");
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleGenerateArticleField(field: "excerpt" | "content") {
    if (!aiConfigured || aiQuotaExhausted) return;
    if (!form.title.trim()) {
      setAiFeedback({
        field,
        type: "error",
        text: "Isi Judul Artikel terlebih dahulu sebelum generate dengan Gemini AI.",
      });
      return;
    }
    setAiGeneratingField(field);
    setAiFeedback(null);
    const catName =
      categories.find((c) => c.id === form.categoryId)?.name ?? "";
    try {
      const res = await fetch("/api/admin/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "article",
          field,
          title: form.title,
          slug: form.slug,
          category: catName,
          tags: form.tagsText,
          excerpt: form.excerpt,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        model?: string;
        quotaExhausted?: boolean;
        result?: {
          excerpt?: string;
          contentRaw?: string;
          tagsText?: string;
        };
        error?: string;
      };
      if (res.status === 429 || data.quotaExhausted) {
        const reason =
          data.error ??
          "Kuota Gemini AI telah habis. Tombol AI dinonaktifkan sementara.";
        setAiQuotaExhausted(true);
        setAiQuotaReason(reason);
        setAiFeedback({ field, type: "error", text: reason });
      } else if (!res.ok || !data.ok || !data.result) {
        setAiFeedback({
          field,
          type: "error",
          text: data.error ?? "Gagal men-generate konten artikel.",
        });
      } else {
        setDirty(true);
        setForm((prev) => ({
          ...prev,
          ...(field === "excerpt" && data.result?.excerpt
            ? { excerpt: data.result.excerpt }
            : {}),
          ...(field === "content" && data.result?.contentRaw
            ? {
                contentRaw: data.result.contentRaw,
                tagsText: data.result.tagsText || prev.tagsText,
              }
            : {}),
        }));
        if (field === "content") setTab("write");
        setAiFeedback({
          field,
          type: "success",
          text:
            field === "excerpt"
              ? `Ringkasan Artikel berhasil dibuat oleh ${data.model ?? "Gemini AI"}.`
              : `Isi Artikel Markdown berhasil dibuat oleh ${data.model ?? "Gemini AI"}.`,
        });
      }
    } catch {
      setAiFeedback({
        field,
        type: "error",
        text: "Gagal terhubung ke server untuk generate Gemini AI. Pastikan koneksi internet stabil lalu coba lagi.",
      });
    } finally {
      setAiGeneratingField(null);
    }
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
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
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal mengunggah thumbnail.",
        });
      } else {
        updateField("thumbnailUrl", data.media.url);
        setFeedback({
          type: "success",
          text: "Thumbnail artikel berhasil diunggah.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi kesalahan jaringan saat mengunggah gambar.",
      });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const tags = form.tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = {
      title: form.title,
      slug: form.slug,
      excerpt: form.excerpt,
      contentRaw: form.contentRaw,
      categoryId: form.categoryId,
      tags,
      thumbnailUrl: form.thumbnailUrl,
      publishStatus: form.publishStatus,
      scheduledAt:
        form.publishStatus === "schedule" && form.scheduledAt
          ? new Date(form.scheduledAt).toISOString()
          : null,
    };

    try {
      const endpoint =
        mode === "edit" && form.id
          ? `/api/admin/articles/${form.id}`
          : "/api/admin/articles";
      const res = await fetch(endpoint, {
        method: mode === "edit" ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal menyimpan artikel.",
        });
        setSaving(false);
        return;
      }

      setDirty(false);
      router.push("/admin/articles");
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi kesalahan jaringan saat menyimpan artikel.",
      });
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6">
      <Card className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="art-title" className="block text-xs font-semibold">
              Judul Artikel *
            </label>
            <input
              id="art-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => updateField("title", e.target.value)}
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="art-slug" className="block text-xs font-semibold">
              Slug URL *
            </label>
            <input
              id="art-slug"
              type="text"
              required
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                updateField("slug", e.target.value.toLowerCase());
              }}
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-sm focus:border-secondary focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-1.5 lg:col-span-3">
            <label htmlFor="art-cat" className="block text-xs font-semibold">
              Kategori *
            </label>
            <select
              id="art-cat"
              required
              value={form.categoryId}
              onChange={(e) => updateField("categoryId", e.target.value)}
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 lg:col-span-4">
            <label htmlFor="art-tags" className="block text-xs font-semibold">
              Tag (pisahkan koma)
            </label>
            <input
              id="art-tags"
              type="text"
              value={form.tagsText}
              onChange={(e) => updateField("tagsText", e.target.value)}
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
            />
          </div>

          <div className="min-w-0 space-y-1.5 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <label htmlFor="art-thumb" className="block text-xs font-semibold">
                Thumbnail (maks 2 MB)
              </label>
              <span className="font-code text-[11px] text-secondary">
                1280 × 800 px (16:10)
              </span>
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <input
                id="art-thumb"
                type="text"
                value={form.thumbnailUrl}
                onChange={(e) => updateField("thumbnailUrl", e.target.value)}
                placeholder="/uploads/..."
                className="min-w-0 flex-1 rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs focus:border-secondary focus:outline-none"
              />
              <label className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold hover:border-secondary">
                {uploading ? (
                  <ButtonLoadingContent
                    label="Memproses..."
                    spinnerClassName="h-3 w-3"
                  />
                ) : (
                  "Unggah"
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                disabled={!form.thumbnailUrl}
                onClick={() => updateField("thumbnailUrl", "")}
                title="Hapus / Reset Thumbnail"
                aria-label="Hapus atau reset thumbnail"
                className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card text-on-surface-variant transition-colors hover:border-red-500/60 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
              </button>
            </div>
            {form.thumbnailUrl.trim() ? (
              <div className="mt-2 overflow-hidden rounded-[12px] border border-outline-variant/80 bg-surface-low">
                <div className="relative aspect-[16/10] w-full max-w-[320px] overflow-hidden bg-surface-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={form.thumbnailUrl.trim()}
                    alt="Pratinjau Thumbnail Artikel"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-outline-variant/60 px-2.5 py-1.5 text-[11px] text-on-surface-variant">
                  <span className="truncate font-code">
                    Pratinjau Thumbnail (16:10)
                  </span>
                  <a
                    href={form.thumbnailUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 font-semibold text-secondary hover:underline"
                  >
                    Buka ↗
                  </a>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="art-excerpt" className="block text-xs font-semibold">
            Ringkasan Artikel *
          </label>
          <div className="relative">
            <textarea
              id="art-excerpt"
              rows={3}
              required
              value={form.excerpt}
              onChange={(e) => updateField("excerpt", e.target.value)}
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low py-2 pr-12 pb-9 pl-3 text-sm focus:border-secondary focus:outline-none"
            />
            <span
              aria-live="polite"
              className={`pointer-events-none absolute bottom-2 left-3 rounded bg-surface-low/90 px-1.5 py-0.5 font-code text-[11px] font-medium ${
                form.excerpt.length > 400
                  ? "text-red-600 dark:text-red-400"
                  : form.excerpt.length >= 360
                    ? "text-amber-700 dark:text-amber-300"
                    : "text-on-surface-variant"
              }`}
            >
              {form.excerpt.length.toLocaleString("id-ID")} / 400 karakter
            </span>
            <button
              type="button"
              disabled={
                aiGeneratingField !== null || !aiConfigured || aiQuotaExhausted
              }
              onClick={() => void handleGenerateArticleField("excerpt")}
              title={
                !aiConfigured
                  ? "Gemini AI belum diaktifkan — atur API Key di Pengaturan Situs"
                  : aiQuotaExhausted
                    ? "Kuota Gemini AI habis — tombol dinonaktifkan sementara"
                    : "Generate Ringkasan Artikel dengan Gemini AI (berdasarkan Judul, Kategori & Tag)"
              }
              aria-label="Generate Ringkasan Artikel dengan Gemini AI"
              className={`absolute right-2 bottom-2 inline-flex h-8 w-8 items-center justify-center rounded-[9px] shadow-sm transition-opacity ${
                !aiConfigured || aiQuotaExhausted
                  ? "cursor-not-allowed bg-outline-variant/70 text-on-surface-variant opacity-60"
                  : "bg-secondary text-on-secondary hover:opacity-90 disabled:opacity-50"
              }`}
            >
              {aiGeneratingField === "excerpt" ? (
                <svg
                  className="h-4 w-4 animate-spin"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="9"
                    stroke="currentColor"
                    strokeOpacity="0.25"
                    strokeWidth="3"
                  />
                  <path
                    d="M21 12a9 9 0 0 0-9-9"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2 14.4 8.6 21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2Zm7 13 1.1 2.9L23 19l-2.9 1.1L19 23l-1.1-2.9L15 19l2.9-1.1L19 15ZM5 2l.9 2.1L8 5l-2.1.9L5 8l-.9-2.1L2 5l2.1-.9L5 2Z" />
                </svg>
              )}
            </button>
          </div>
          {aiFeedback?.field === "excerpt" ? (
            <p
              role="status"
              className={`rounded-[9px] px-3 py-1.5 text-xs font-medium ${
                aiFeedback.type === "success"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "bg-red-500/10 text-red-600 dark:text-red-400"
              }`}
            >
              {aiFeedback.text}
            </p>
          ) : null}
        </div>

        {/* Editor Markdown + Pratinjau Aman */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="art-content" className="text-xs font-semibold">
              Isi Artikel (Markdown — otomatis disanitasi di server) *
            </label>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setTab("write")}
                className={`rounded-[8px] px-3 py-1 text-xs font-semibold ${
                  tab === "write"
                    ? "bg-primary text-on-primary"
                    : "border border-outline-variant text-on-surface-variant"
                }`}
              >
                Tulis
              </button>
              <button
                type="button"
                onClick={openPreview}
                className={`rounded-[8px] px-3 py-1 text-xs font-semibold ${
                  tab === "preview"
                    ? "bg-primary text-on-primary"
                    : "border border-outline-variant text-on-surface-variant"
                }`}
              >
                Pratinjau Aman
              </button>
            </div>
          </div>

          {tab === "write" ? (
            <div className="space-y-1.5">
              {/* Baris bantu penyisipan gambar ke tengah isi artikel */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-outline-variant/80 bg-surface-card px-2.5 py-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      insertMarkdownImageAtCursor(
                        "https://contoh.com/gambar.jpg",
                        "Keterangan foto"
                      )
                    }
                    className="rounded-[7px] border border-outline-variant/80 bg-surface-low px-2.5 py-1 font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary"
                  >
                    + Sisipkan Link Foto
                  </button>
                  <label className="inline-flex cursor-pointer items-center rounded-[7px] border border-outline-variant/80 bg-surface-low px-2.5 py-1 font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary">
                    {uploadingInlineImg ? (
                      <ButtonLoadingContent
                        label="Memproses..."
                        spinnerClassName="h-3 w-3"
                      />
                    ) : (
                      "↑ Unggah & Sisipkan Foto"
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingInlineImg}
                      onChange={(e) => void handleInlineImageUpload(e)}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="flex items-center gap-1.5 text-on-surface-variant">
                  <span className="hidden sm:inline">
                    Sintaks foto:{" "}
                    <code className="rounded bg-surface-low px-1.5 py-0.5 font-code text-[10.5px] text-primary">
                      ![Keterangan](https://link-gambar.jpg)
                    </code>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowImageGuide((v) => !v)}
                    title="Petunjuk menyisipkan foto di tengah artikel"
                    aria-label="Petunjuk menyisipkan foto di tengah artikel"
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-outline-variant bg-surface-low font-bold text-on-surface-variant hover:border-secondary hover:text-secondary"
                  >
                    i
                  </button>
                </div>
              </div>

              {showImageGuide ? (
                <div className="rounded-[10px] border border-secondary/35 bg-primary-container/25 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-on-surface">
                  <p className="font-semibold text-primary">
                    Cara Menyisipkan Foto di Tengah Isi Artikel:
                  </p>
                  <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-on-surface-variant">
                    <li>
                      Letakkan kursor di antara paragraf tempat Anda ingin foto
                      tampil.
                    </li>
                    <li>
                      Klik <strong>+ Sisipkan Link Foto</strong> lalu ganti URL
                      dengan tautan gambar langsung (format{" "}
                      <code className="font-code text-on-surface">
                        ![Deskripsi foto](https://domain.com/foto.webp)
                      </code>
                      ), <strong>atau</strong> klik{" "}
                      <strong>↑ Unggah &amp; Sisipkan Foto</strong> agar foto
                      otomatis terunggah ke storage &amp; masuk ke artikel.
                    </li>
                    <li>
                      Beri 1 baris kosong di atas dan bawah agar gambar tampil
                      rapi di tengah paragraf, lalu cek lewat tab{" "}
                      <strong>Pratinjau Aman</strong>.
                    </li>
                  </ol>
                </div>
              ) : null}

              <div className="relative">
                <textarea
                  ref={contentTextareaRef}
                  id="art-content"
                  rows={12}
                  required
                  value={form.contentRaw}
                  onChange={(e) => updateField("contentRaw", e.target.value)}
                  className="w-full rounded-[12px] border border-outline-variant bg-surface-low py-3 pr-12 pb-12 pl-3 font-code text-xs leading-relaxed focus:border-secondary focus:outline-none sm:text-sm"
                />
              <span
                aria-live="polite"
                className={`pointer-events-none absolute bottom-3 left-3 rounded bg-surface-low/90 px-1.5 py-0.5 font-code text-[11px] font-medium ${
                  form.contentRaw.length > 100000
                    ? "text-red-600 dark:text-red-400"
                    : form.contentRaw.length >= 90000
                      ? "text-amber-700 dark:text-amber-300"
                      : "text-on-surface-variant"
                }`}
              >
                {form.contentRaw.length.toLocaleString("id-ID")} / 100.000
                karakter
              </span>
              <button
                type="button"
                disabled={
                  aiGeneratingField !== null || !aiConfigured || aiQuotaExhausted
                }
                onClick={() => void handleGenerateArticleField("content")}
                title={
                  !aiConfigured
                    ? "Gemini AI belum diaktifkan — atur API Key di Pengaturan Situs"
                    : aiQuotaExhausted
                      ? "Kuota Gemini AI habis — tombol dinonaktifkan sementara"
                      : "Generate Isi Artikel Markdown dengan Gemini AI (berdasarkan Judul, Kategori, Ringkasan & Tag)"
                }
                aria-label="Generate Isi Artikel Markdown dengan Gemini AI"
                className={`absolute right-3 bottom-3 inline-flex h-9 w-9 items-center justify-center rounded-[10px] shadow-sm transition-opacity ${
                  !aiConfigured || aiQuotaExhausted
                    ? "cursor-not-allowed bg-outline-variant/70 text-on-surface-variant opacity-60"
                    : "bg-secondary text-on-secondary hover:opacity-90 disabled:opacity-50"
                }`}
              >
                {aiGeneratingField === "content" ? (
                  <svg
                    className="h-4 w-4 animate-spin"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle
                      cx="12"
                      cy="12"
                      r="9"
                      stroke="currentColor"
                      strokeOpacity="0.25"
                      strokeWidth="3"
                    />
                    <path
                      d="M21 12a9 9 0 0 0-9-9"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 2 14.4 8.6 21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2Zm7 13 1.1 2.9L23 19l-2.9 1.1L19 23l-1.1-2.9L15 19l2.9-1.1L19 15ZM5 2l.9 2.1L8 5l-2.1.9L5 8l-.9-2.1L2 5l2.1-.9L5 2Z" />
                  </svg>
                )}
              </button>
              </div>
            </div>
          ) : (
            <div className="min-h-[260px] rounded-[12px] border border-outline-variant bg-surface-low p-5">
              {previewLoading ? (
                <p className="text-xs text-on-surface-variant">
                  Merender pratinjau aman di server...
                </p>
              ) : (
                <ArticleBody html={previewHtml} />
              )}
            </div>
          )}

          {aiQuotaExhausted ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300"
            >
              <span>
                ⚠ <strong>Kuota Gemini AI habis:</strong>{" "}
                {aiQuotaReason ||
                  "Tombol AI dinonaktifkan sementara. Ganti API Key atau model di Pengaturan Situs, atau coba lagi nanti."}
              </span>
              <Link
                href="/admin/settings"
                className="shrink-0 font-semibold underline hover:opacity-80"
              >
                Buka Pengaturan AI →
              </Link>
            </div>
          ) : aiFeedback?.field === "content" ? (
            <p
              role="status"
              className={`rounded-[9px] px-3 py-1.5 text-xs font-medium ${
                aiFeedback.type === "success"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "bg-red-500/10 text-red-600 dark:text-red-400"
              }`}
            >
              {aiFeedback.text}
            </p>
          ) : null}
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="art-publish" className="block text-xs font-semibold">
              Status Publikasi CMS
            </label>
            <select
              id="art-publish"
              value={form.publishStatus}
              onChange={(e) =>
                updateField(
                  "publishStatus",
                  e.target.value as ArticleFormValues["publishStatus"]
                )
              }
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
            >
              <option value="draft">Draft</option>
              <option value="pending">Pending (Ajukan Review)</option>
              {canPublish ? (
                <>
                  <option value="schedule">Schedule (Jadwalkan)</option>
                  <option value="publish">Publish (Terbitkan Sekarang)</option>
                </>
              ) : null}
            </select>
          </div>

          {form.publishStatus === "schedule" ? (
            <div className="space-y-1.5">
              <label htmlFor="art-schedule" className="block text-xs font-semibold">
                Waktu Jadwal Publikasi *
              </label>
              <input
                id="art-schedule"
                type="datetime-local"
                required
                value={form.scheduledAt}
                onChange={(e) => updateField("scheduledAt", e.target.value)}
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>
          ) : null}
        </div>

        {feedback ? (
          <p
            role="status"
            className={`text-xs font-medium ${
              feedback.type === "success"
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {feedback.text}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Link
            href="/admin/articles"
            className="rounded-[12px] border border-outline-variant px-4 py-2 text-sm font-semibold text-on-surface-variant hover:border-secondary"
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={saving}
            aria-busy={saving || undefined}
            className="inline-flex items-center justify-center rounded-[12px] bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {saving ? (
              <ButtonLoadingContent label="Memproses..." />
            ) : mode === "edit" ? (
              "Simpan Perubahan Artikel"
            ) : (
              "Simpan Artikel"
            )}
          </button>
        </div>
      </Card>
    </form>
  );
}
