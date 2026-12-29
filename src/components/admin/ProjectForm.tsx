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
import { ProjectAttachmentsField } from "@/components/admin/ProjectAttachmentsField";
import { ArticleBody } from "@/components/public/ArticleBody";
import { Card } from "@/components/ui/Card";
import { ButtonLoadingContent } from "@/components/ui/SpinnerIcon";
import type { ProjectAttachmentItem } from "@/lib/cms/project-attachments";
import { generateSafeSlug } from "@/lib/cms/slug";

export interface ProjectFormValues {
  id?: string;
  title: string;
  slug: string;
  repoLabel: string;
  summary: string;
  description: string;
  featuresText: string;
  techStackText: string;
  lifecycleStatus: "rilis" | "progres" | "update" | "plan";
  publishStatus: "draft" | "pending" | "schedule" | "publish";
  version: string;
  demoUrl: string;
  githubUrl: string;
  localSetupMd: string;
  thumbnailUrl: string;
  attachments?: ProjectAttachmentItem[];
  scheduledAt: string;
}

interface ProjectFormProps {
  mode: "create" | "edit";
  canPublish: boolean;
  initialValues?: ProjectFormValues;
}

const DEFAULT_VALUES: ProjectFormValues = {
  title: "",
  slug: "",
  repoLabel: "",
  summary: "",
  description: "",
  featuresText: "",
  techStackText: "Next.js, Tailwind CSS",
  lifecycleStatus: "progres",
  publishStatus: "draft",
  version: "v0.1.0",
  demoUrl: "",
  githubUrl: "",
  localSetupMd: "",
  thumbnailUrl: "",
  attachments: [],
  scheduledAt: "",
};

export function ProjectForm({
  mode,
  canPublish,
  initialValues,
}: ProjectFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<ProjectFormValues>(
    initialValues ?? DEFAULT_VALUES
  );
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [aiGeneratingField, setAiGeneratingField] = useState<
    "summary" | "description" | null
  >(null);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [aiQuotaExhausted, setAiQuotaExhausted] = useState(false);
  const [aiQuotaReason, setAiQuotaReason] = useState("");
  const [aiFeedback, setAiFeedback] = useState<{
    field: "summary" | "description";
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [descTab, setDescTab] = useState<"write" | "preview">("write");
  const [descPreviewHtml, setDescPreviewHtml] = useState("");
  const [descPreviewLoading, setDescPreviewLoading] = useState(false);
  const descTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  async function openDescPreview() {
    setDescTab("preview");
    setDescPreviewLoading(true);
    try {
      const res = await fetch("/api/admin/preview/markdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown: form.description }),
      });
      const data = (await res.json()) as { html?: string };
      setDescPreviewHtml(data.html ?? "");
    } catch {
      setDescPreviewHtml("<p>Gagal memuat pratinjau Markdown.</p>");
    } finally {
      setDescPreviewLoading(false);
    }
  }

  function insertDescSnippet(
    before: string,
    after = "",
    placeholder = "teks"
  ) {
    setDescTab("write");
    const el = descTextareaRef.current;
    const current = form.description;
    if (!el) {
      updateField("description", `${current}${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || placeholder;
    const next =
      current.slice(0, start) + before + selected + after + current.slice(end);
    updateField("description", next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + before.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  }

  async function handleImportReadmeFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const trimmed = text.trim().slice(0, 15000);
      if (trimmed) {
        updateField("description", trimmed);
        setDescTab("write");
        setAiFeedback({
          field: "description",
          type: "success",
          text: `Berhasil memuat isi dari ${file.name} (${trimmed.length.toLocaleString("id-ID")} karakter).`,
        });
      }
    } catch {
      setAiFeedback({
        field: "description",
        type: "error",
        text: "Gagal membaca berkas README.md.",
      });
    } finally {
      e.target.value = "";
    }
  }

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

  function updateField<K extends keyof ProjectFormValues>(
    key: K,
    value: ProjectFormValues[K]
  ) {
    setDirty(true);
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "title" && !slugTouched) {
        next.slug = generateSafeSlug(String(value), "proyek");
      }
      return next;
    });
  }

  async function handleGenerateProjectField(
    field: "summary" | "description"
  ) {
    if (!aiConfigured || aiQuotaExhausted) return;
    if (!form.title.trim()) {
      setAiFeedback({
        field,
        type: "error",
        text: "Isi Nama Proyek terlebih dahulu sebelum generate dengan Gemini AI.",
      });
      return;
    }
    setAiGeneratingField(field);
    setAiFeedback(null);
    try {
      const res = await fetch("/api/admin/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "project",
          field,
          title: form.title,
          slug: form.slug,
          repoLabel: form.repoLabel,
          techStack: form.techStackText,
          githubUrl: form.githubUrl,
          summary: form.summary,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        model?: string;
        quotaExhausted?: boolean;
        result?: {
          summary?: string;
          description?: string;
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
          text: data.error ?? "Gagal men-generate teks dengan Gemini AI.",
        });
      } else {
        setDirty(true);
        setForm((prev) => ({
          ...prev,
          ...(field === "summary" && data.result?.summary
            ? { summary: data.result.summary }
            : {}),
          ...(field === "description" && data.result?.description
            ? { description: data.result.description }
            : {}),
        }));
        setAiFeedback({
          field,
          type: "success",
          text:
            field === "summary"
              ? `Ringkasan Singkat berhasil dibuat oleh ${data.model ?? "Gemini AI"}.`
              : `Tentang Proyek & Tujuan berhasil dibuat oleh ${data.model ?? "Gemini AI"}.`,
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
          text: "Thumbnail berhasil diunggah.",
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

    const features = form.featuresText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [title, ...rest] = line.split(":");
        return {
          title: title.trim(),
          description: rest.join(":").trim(),
        };
      });

    const techStack = form.techStackText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const payload = {
      title: form.title,
      slug: form.slug,
      repoLabel: form.repoLabel,
      summary: form.summary,
      description: form.description,
      features,
      techStack,
      lifecycleStatus: form.lifecycleStatus,
      publishStatus: form.publishStatus,
      version: form.version,
      demoUrl: form.demoUrl,
      githubUrl: form.githubUrl,
      localSetupMd: form.localSetupMd,
      thumbnailUrl: form.thumbnailUrl,
      attachments: form.attachments ?? [],
      scheduledAt:
        form.publishStatus === "schedule" && form.scheduledAt
          ? new Date(form.scheduledAt).toISOString()
          : null,
    };

    try {
      const endpoint =
        mode === "edit" && form.id
          ? `/api/admin/projects/${form.id}`
          : "/api/admin/projects";
      const res = await fetch(endpoint, {
        method: mode === "edit" ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal menyimpan proyek.",
        });
        setSaving(false);
        return;
      }

      setDirty(false);
      router.push("/admin/projects");
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi kesalahan jaringan saat menyimpan proyek.",
      });
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6">
      <Card className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="proj-title" className="block text-xs font-semibold">
              Nama Proyek *
            </label>
            <input
              id="proj-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => updateField("title", e.target.value)}
              placeholder="Contoh: AksaraCode"
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="proj-slug" className="block text-xs font-semibold">
              Slug URL *
            </label>
            <input
              id="proj-slug"
              type="text"
              required
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                updateField("slug", e.target.value.toLowerCase());
              }}
              placeholder="aksaracode"
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-sm focus:border-secondary focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="proj-lifecycle" className="block text-xs font-semibold">
              Status Siklus Hidup
            </label>
            <select
              id="proj-lifecycle"
              value={form.lifecycleStatus}
              onChange={(e) =>
                updateField(
                  "lifecycleStatus",
                  e.target.value as ProjectFormValues["lifecycleStatus"]
                )
              }
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
            >
              <option value="rilis">Rilis</option>
              <option value="progres">Progres</option>
              <option value="update">Update</option>
              <option value="plan">Plan</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="proj-version" className="block text-xs font-semibold">
              Versi Rilis
            </label>
            <input
              id="proj-version"
              type="text"
              required
              value={form.version}
              onChange={(e) => updateField("version", e.target.value)}
              placeholder="v1.0.0"
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-sm focus:border-secondary focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="proj-repo" className="block text-xs font-semibold">
              Label Repositori
            </label>
            <input
              id="proj-repo"
              type="text"
              value={form.repoLabel}
              onChange={(e) => updateField("repoLabel", e.target.value)}
              placeholder="jawadev/aksaracode"
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-sm focus:border-secondary focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="proj-summary" className="block text-xs font-semibold">
            Ringkasan Singkat *
          </label>
          <div className="relative">
            <textarea
              id="proj-summary"
              rows={3}
              required
              value={form.summary}
              onChange={(e) => updateField("summary", e.target.value)}
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low py-2 pr-12 pb-9 pl-3 text-sm focus:border-secondary focus:outline-none"
            />
            <span
              aria-live="polite"
              className={`pointer-events-none absolute bottom-2 left-3 rounded bg-surface-low/90 px-1.5 py-0.5 font-code text-[11px] font-medium ${
                form.summary.length > 400
                  ? "text-red-600 dark:text-red-400"
                  : form.summary.length >= 360
                    ? "text-amber-700 dark:text-amber-300"
                    : "text-on-surface-variant"
              }`}
            >
              {form.summary.length.toLocaleString("id-ID")} / 400 karakter
            </span>
            <button
              type="button"
              disabled={
                aiGeneratingField !== null || !aiConfigured || aiQuotaExhausted
              }
              onClick={() => void handleGenerateProjectField("summary")}
              title={
                !aiConfigured
                  ? "Gemini AI belum diaktifkan — atur API Key di Pengaturan Situs"
                  : aiQuotaExhausted
                    ? "Kuota Gemini AI habis — tombol dinonaktifkan sementara"
                    : "Generate Ringkasan Singkat dengan Gemini AI (berdasarkan Nama Proyek, Slug & Repo)"
              }
              aria-label="Generate Ringkasan Singkat dengan Gemini AI"
              className={`absolute right-2 bottom-2 inline-flex h-8 w-8 items-center justify-center rounded-[9px] shadow-sm transition-opacity ${
                !aiConfigured || aiQuotaExhausted
                  ? "cursor-not-allowed bg-outline-variant/70 text-on-surface-variant opacity-60"
                  : "bg-secondary text-on-secondary hover:opacity-90 disabled:opacity-50"
              }`}
            >
              {aiGeneratingField === "summary" ? (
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
          {aiFeedback?.field === "summary" ? (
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

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="proj-desc" className="block text-xs font-semibold">
              Tentang Proyek &amp; Tujuan (README.md / Markdown) *
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="cursor-pointer rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant transition-colors hover:border-secondary hover:text-secondary">
                ↑ Impor README.md
                <input
                  type="file"
                  accept=".md,.markdown,.txt,text/markdown,text/plain"
                  onChange={(e) => void handleImportReadmeFile(e)}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setDescTab("write")}
                className={`rounded-[8px] px-3 py-1 text-xs font-semibold ${
                  descTab === "write"
                    ? "bg-primary text-on-primary"
                    : "border border-outline-variant text-on-surface-variant hover:border-secondary"
                }`}
              >
                Tulis
              </button>
              <button
                type="button"
                onClick={() => void openDescPreview()}
                className={`rounded-[8px] px-3 py-1 text-xs font-semibold ${
                  descTab === "preview"
                    ? "bg-primary text-on-primary"
                    : "border border-outline-variant text-on-surface-variant hover:border-secondary"
                }`}
              >
                Pratinjau README
              </button>
            </div>
          </div>

          {descTab === "write" ? (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1 rounded-[10px] border border-outline-variant/80 bg-surface-card px-2 py-1.5">
                {[
                  {
                    label: "H2",
                    title: "Subjudul (##)",
                    action: () => insertDescSnippet("\n## ", "\n", "Judul Bagian"),
                  },
                  {
                    label: "H3",
                    title: "Sub-bagian (###)",
                    action: () => insertDescSnippet("\n### ", "\n", "Sub Bagian"),
                  },
                  {
                    label: "B",
                    title: "Tebal (**teks**)",
                    action: () => insertDescSnippet("**", "**", "teks tebal"),
                  },
                  {
                    label: "I",
                    title: "Miring (*teks*)",
                    action: () => insertDescSnippet("*", "*", "teks miring"),
                  },
                  {
                    label: "List",
                    title: "Daftar poin",
                    action: () => insertDescSnippet("\n- ", "", "Poin fitur"),
                  },
                  {
                    label: "</>",
                    title: "Blok kode Markdown",
                    action: () =>
                      insertDescSnippet("\n```bash\n", "\n```\n", "npm run dev"),
                  },
                  {
                    label: "Link",
                    title: "Sisipkan tautan",
                    action: () =>
                      insertDescSnippet("[", "](https://contoh.com)", "Teks Tautan"),
                  },
                ].map((tool) => (
                  <button
                    key={tool.label}
                    type="button"
                    title={tool.title}
                    onClick={tool.action}
                    className="rounded-[7px] border border-outline-variant/70 bg-surface-low px-2 py-1 font-code text-[11px] font-semibold text-on-surface-variant transition-colors hover:border-secondary hover:text-secondary"
                  >
                    {tool.label}
                  </button>
                ))}
              </div>
              <div className="relative">
                <textarea
                  ref={descTextareaRef}
                  id="proj-desc"
                  rows={8}
                  required
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder={"## Tentang Proyek\n\nJelaskan tujuan, arsitektur, dan manfaat proyek menggunakan format README.md (Markdown)..."}
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low py-2.5 pr-12 pb-10 pl-3 font-code text-xs leading-relaxed focus:border-secondary focus:outline-none sm:text-sm"
                />
                <span
                  aria-live="polite"
                  className={`pointer-events-none absolute bottom-2.5 left-3 rounded bg-surface-low/90 px-1.5 py-0.5 font-code text-[11px] font-medium ${
                    form.description.length > 15000
                      ? "text-red-600 dark:text-red-400"
                      : form.description.length >= 13500
                        ? "text-amber-700 dark:text-amber-300"
                        : "text-on-surface-variant"
                  }`}
                >
                  {form.description.length.toLocaleString("id-ID")} / 15.000
                  karakter
                </span>
                <button
                  type="button"
                  disabled={
                    aiGeneratingField !== null ||
                    !aiConfigured ||
                    aiQuotaExhausted
                  }
                  onClick={() => void handleGenerateProjectField("description")}
                  title={
                    !aiConfigured
                      ? "Gemini AI belum diaktifkan — atur API Key di Pengaturan Situs"
                      : aiQuotaExhausted
                        ? "Kuota Gemini AI habis — tombol dinonaktifkan sementara"
                        : "Generate Tentang Proyek & Tujuan dengan Gemini AI (berdasarkan Nama Proyek, Slug & Repo)"
                  }
                  aria-label="Generate Tentang Proyek dan Tujuan dengan Gemini AI"
                  className={`absolute right-2.5 bottom-2.5 inline-flex h-8 w-8 items-center justify-center rounded-[9px] shadow-sm transition-opacity ${
                    !aiConfigured || aiQuotaExhausted
                      ? "cursor-not-allowed bg-outline-variant/70 text-on-surface-variant opacity-60"
                      : "bg-secondary text-on-secondary hover:opacity-90 disabled:opacity-50"
                  }`}
                >
                  {aiGeneratingField === "description" ? (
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
            <div className="min-h-[200px] rounded-[12px] border border-outline-variant bg-surface-low p-5">
              {descPreviewLoading ? (
                <div className="text-xs text-on-surface-variant">
                  <ButtonLoadingContent label="Memproses pratinjau README.md..." />
                </div>
              ) : form.description.trim() ? (
                <ArticleBody html={descPreviewHtml} />
              ) : (
                <p className="text-xs text-on-surface-variant">
                  Belum ada isi Tentang Proyek untuk dipratinjau.
                </p>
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
          ) : aiFeedback?.field === "description" ? (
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="proj-demo" className="block text-xs font-semibold">
              URL Demo Langsung
            </label>
            <input
              id="proj-demo"
              type="url"
              value={form.demoUrl}
              onChange={(e) => updateField("demoUrl", e.target.value)}
              placeholder="https://contoh.vercel.app"
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="proj-github" className="block text-xs font-semibold">
              URL GitHub
            </label>
            <input
              id="proj-github"
              type="url"
              value={form.githubUrl}
              onChange={(e) => updateField("githubUrl", e.target.value)}
              placeholder="https://github.com/jawadev/proyek"
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="proj-stack" className="block text-xs font-semibold">
              Tech Stack (pisahkan dengan koma)
            </label>
            <input
              id="proj-stack"
              type="text"
              value={form.techStackText}
              onChange={(e) => updateField("techStackText", e.target.value)}
              placeholder="Next.js, Tailwind CSS, Prisma"
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
            />
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <label htmlFor="proj-thumb" className="block text-xs font-semibold">
                Thumbnail (URL atau Unggah JPG/PNG/WebP maks 2 MB)
              </label>
              <span className="font-code text-[11px] text-secondary">
                Rekomendasi: 1280 × 800 px (16:10)
              </span>
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <input
                id="proj-thumb"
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
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="proj-features" className="block text-xs font-semibold">
            Fitur Utama (satu baris per fitur, format `Judul: Deskripsi`)
          </label>
          {(() => {
            const lines = form.featuresText
              .split(/\r?\n/)
              .map((l) => l.trim())
              .filter(Boolean);
            const hasLongTitle = lines.some((l) => {
              const idx = l.indexOf(":");
              const t = idx > 0 ? l.slice(0, idx).trim() : l;
              return t.length > 120;
            });
            const hasLongDesc = lines.some((l) => {
              const idx = l.indexOf(":");
              const d = idx > 0 ? l.slice(idx + 1).trim() : "";
              return d.length > 300;
            });
            return (
              <div className="relative">
                <textarea
                  id="proj-features"
                  rows={4}
                  value={form.featuresText}
                  onChange={(e) => updateField("featuresText", e.target.value)}
                  placeholder={"Pratinjau Real-Time: Render instan tanpa reload.\nMode Gelap: Konsisten dengan token warna."}
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 pt-2 pb-8 font-code text-xs focus:border-secondary focus:outline-none"
                />
                <span
                  aria-live="polite"
                  className={`pointer-events-none absolute bottom-2 left-3 rounded bg-surface-low/90 px-1.5 py-0.5 font-code text-[11px] font-medium ${
                    hasLongTitle || hasLongDesc || lines.length > 20
                      ? "text-red-600 dark:text-red-400"
                      : "text-on-surface-variant"
                  }`}
                >
                  {form.featuresText.length.toLocaleString("id-ID")} karakter ·{" "}
                  {lines.length}/20 fitur
                  {hasLongTitle
                    ? " · ⚠ Ada judul fitur > 120 karakter (gunakan ':')"
                    : hasLongDesc
                      ? " · ⚠ Ada deskripsi fitur > 300 karakter"
                      : " · maks 120/judul"}
                </span>
              </div>
            );
          })()}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="proj-setup" className="block text-xs font-semibold">
            Instruksi Menjalankan Secara Lokal
          </label>
          <div className="relative">
            <textarea
              id="proj-setup"
              rows={3}
              value={form.localSetupMd}
              onChange={(e) => updateField("localSetupMd", e.target.value)}
              placeholder={"git clone https://github.com/jawadev/proyek.git\ncd proyek\nnpm install && npm run dev"}
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 pt-2 pb-8 font-code text-xs focus:border-secondary focus:outline-none"
            />
            <span
              aria-live="polite"
              className={`pointer-events-none absolute bottom-2 left-3 rounded bg-surface-low/90 px-1.5 py-0.5 font-code text-[11px] font-medium ${
                form.localSetupMd.length > 5000
                  ? "text-red-600 dark:text-red-400"
                  : form.localSetupMd.length >= 4500
                    ? "text-amber-700 dark:text-amber-300"
                    : "text-on-surface-variant"
              }`}
            >
              {form.localSetupMd.length.toLocaleString("id-ID")} / 5.000 karakter
            </span>
          </div>
        </div>
      </Card>

      <ProjectAttachmentsField
        items={form.attachments ?? []}
        onChange={(next) => updateField("attachments", next)}
      />

      <Card className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="proj-publish" className="block text-xs font-semibold">
              Status Publikasi CMS
            </label>
            <select
              id="proj-publish"
              value={form.publishStatus}
              onChange={(e) =>
                updateField(
                  "publishStatus",
                  e.target.value as ProjectFormValues["publishStatus"]
                )
              }
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
            >
              <option value="draft">Draft (Belum Tayang)</option>
              <option value="pending">Pending (Ajukan Review)</option>
              {canPublish ? (
                <>
                  <option value="schedule">Schedule (Jadwalkan)</option>
                  <option value="publish">Publish (Tayangkan Sekarang)</option>
                </>
              ) : null}
            </select>
          </div>

          {form.publishStatus === "schedule" ? (
            <div className="space-y-1.5">
              <label htmlFor="proj-schedule" className="block text-xs font-semibold">
                Waktu Jadwal Publikasi *
              </label>
              <input
                id="proj-schedule"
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
            href="/admin/projects"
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
              "Simpan Perubahan Proyek"
            ) : (
              "Simpan Proyek"
            )}
          </button>
        </div>
      </Card>
    </form>
  );
}
