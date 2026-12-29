"use client";

import { useState, type ChangeEvent } from "react";
import { Card } from "@/components/ui/Card";
import { ButtonLoadingContent } from "@/components/ui/SpinnerIcon";
import {
  formatFileSizeLabel,
  inferAttachmentKindFromUrl,
  MAX_PROJECT_ATTACHMENTS,
  type ProjectAttachmentItem,
} from "@/lib/cms/project-attachments";

interface ProjectAttachmentsFieldProps {
  items: ProjectAttachmentItem[];
  onChange: (next: ProjectAttachmentItem[]) => void;
}

const MAX_RAW_IMAGE_MB = 15;
const MAX_PDF_MB = 5;
const MAX_COMPRESSED_WIDTH = 1600;
const COMPRESS_QUALITY = 0.82;

async function compressImageInBrowser(
  file: File
): Promise<{ file: File; originalBytes: number; compressedBytes: number }> {
  const originalBytes = file.size;

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal membaca gambar."));
      el.src = bitmapUrl;
    });

    const scale =
      img.width > MAX_COMPRESSED_WIDTH ? MAX_COMPRESSED_WIDTH / img.width : 1;
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { file, originalBytes, compressedBytes: originalBytes };
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Coba WebP terlebih dahulu (lebih hemat), fallback ke JPEG bila browser menolak
    let blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", COMPRESS_QUALITY)
    );
    let outMime = "image/webp";
    let outExt = "webp";

    if (!blob || blob.type !== "image/webp") {
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", COMPRESS_QUALITY)
      );
      outMime = "image/jpeg";
      outExt = "jpg";
    }

    if (!blob) {
      return { file, originalBytes, compressedBytes: originalBytes };
    }

    // Jika hasil kompres lebih besar dari file asli (dan file asli <= 2 MB), pakai file asli
    if (blob.size >= originalBytes && originalBytes <= 2 * 1024 * 1024) {
      return { file, originalBytes, compressedBytes: originalBytes };
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "screenshot";
    const compressedFile = new File([blob], `${baseName}.${outExt}`, {
      type: outMime,
    });
    return {
      file: compressedFile,
      originalBytes,
      compressedBytes: compressedFile.size,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function ProjectAttachmentsField({
  items,
  onChange,
}: ProjectAttachmentsFieldProps) {
  const [urlInput, setUrlInput] = useState("");
  const [titleInput, setTitleInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const remainingSlots = Math.max(0, MAX_PROJECT_ATTACHMENTS - items.length);

  async function handleFilesSelected(e: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (selected.length === 0) return;

    if (remainingSlots <= 0) {
      setStatusMsg({
        type: "error",
        text: `Batas maksimal ${MAX_PROJECT_ATTACHMENTS} file sudah tercapai. Hapus salah satu item terlebih dahulu.`,
      });
      return;
    }

    const filesToProcess = selected.slice(0, remainingSlots);
    const skippedCount = selected.length - filesToProcess.length;

    setUploading(true);
    setStatusMsg(null);

    const added: ProjectAttachmentItem[] = [];
    const errors: string[] = [];
    let totalOrigImg = 0;
    let totalCompImg = 0;

    try {
      for (const rawFile of filesToProcess) {
        const isPdf = rawFile.type === "application/pdf";
        const isImage =
          rawFile.type === "image/jpeg" ||
          rawFile.type === "image/png" ||
          rawFile.type === "image/webp";

        if (!isPdf && !isImage) {
          errors.push(`${rawFile.name}: format harus JPG, PNG, WebP, atau PDF.`);
          continue;
        }

        if (isPdf && rawFile.size > MAX_PDF_MB * 1024 * 1024) {
          errors.push(`${rawFile.name}: ukuran PDF melebihi ${MAX_PDF_MB} MB.`);
          continue;
        }

        if (isImage && rawFile.size > MAX_RAW_IMAGE_MB * 1024 * 1024) {
          errors.push(
            `${rawFile.name}: ukuran gambar mentah melebihi ${MAX_RAW_IMAGE_MB} MB.`
          );
          continue;
        }

        let uploadFile = rawFile;
        if (isImage) {
          const compressed = await compressImageInBrowser(rawFile);
          uploadFile = compressed.file;
          totalOrigImg += compressed.originalBytes;
          totalCompImg += compressed.compressedBytes;
        }

        const fd = new FormData();
        fd.append("file", uploadFile);
        if (isPdf) fd.append("allowPdf", "true");

        const res = await fetch("/api/admin/media", {
          method: "POST",
          body: fd,
        });
        const data = (await res.json()) as {
          ok?: boolean;
          media?: { url: string };
          error?: string;
        };

        if (!res.ok || !data.ok || !data.media?.url) {
          errors.push(
            `${rawFile.name}: ${data.error ?? "gagal diunggah ke server."}`
          );
          continue;
        }

        const cleanTitle = rawFile.name.replace(/\.[^.]+$/, "").slice(0, 100);
        added.push({
          id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          kind: isPdf ? "pdf" : "image",
          url: data.media.url,
          title: cleanTitle,
          sizeBytes: uploadFile.size,
        });
      }

      if (added.length > 0) {
        onChange([...items, ...added]);
      }

      const parts: string[] = [];
      if (added.length > 0) {
        let savedInfo = "";
        if (totalOrigImg > 0 && totalCompImg < totalOrigImg) {
          const pct = Math.round(
            ((totalOrigImg - totalCompImg) / totalOrigImg) * 100
          );
          savedInfo = ` (gambar otomatis dikompresi, hemat ${pct}%)`;
        }
        parts.push(`${added.length} file berhasil diunggah${savedInfo}.`);
      }
      if (skippedCount > 0) {
        parts.push(
          `${skippedCount} file dilewati karena batas maksimal ${MAX_PROJECT_ATTACHMENTS} file.`
        );
      }
      if (errors.length > 0) {
        parts.push(errors.join(" "));
      }

      setStatusMsg({
        type: errors.length > 0 && added.length === 0 ? "error" : "success",
        text: parts.join(" "),
      });
    } catch {
      setStatusMsg({
        type: "error",
        text: "Terjadi gangguan jaringan saat mengunggah file.",
      });
    } finally {
      setUploading(false);
    }
  }

  function handleAddUrl() {
    setStatusMsg(null);
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setStatusMsg({
        type: "error",
        text: "Masukkan URL gambar atau dokumen PDF terlebih dahulu.",
      });
      return;
    }
    if (remainingSlots <= 0) {
      setStatusMsg({
        type: "error",
        text: `Batas maksimal ${MAX_PROJECT_ATTACHMENTS} file sudah tercapai.`,
      });
      return;
    }

    const isRelative = trimmed.startsWith("/") && !trimmed.startsWith("//");
    let validUrl = isRelative;
    if (!isRelative) {
      try {
        const u = new URL(trimmed);
        validUrl = u.protocol === "http:" || u.protocol === "https:";
      } catch {
        validUrl = false;
      }
    }

    if (!validUrl) {
      setStatusMsg({
        type: "error",
        text: "URL tidak valid. Gunakan awalan https://, http://, atau /uploads/...",
      });
      return;
    }

    const kind = inferAttachmentKindFromUrl(trimmed);
    const defaultTitle =
      titleInput.trim() ||
      (kind === "pdf"
        ? `Dokumentasi PDF ${items.length + 1}`
        : `Screenshot ${items.length + 1}`);

    onChange([
      ...items,
      {
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        kind,
        url: trimmed,
        title: defaultTitle.slice(0, 120),
      },
    ]);
    setUrlInput("");
    setTitleInput("");
    setStatusMsg({
      type: "success",
      text: `${kind === "pdf" ? "URL PDF dokumentasi" : "URL screenshot"} berhasil ditambahkan.`,
    });
  }

  function moveItem(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
  }

  function removeItem(id: string) {
    onChange(items.filter((i) => i.id !== id));
  }

  function updateItemTitle(id: string, title: string) {
    onChange(items.map((i) => (i.id === id ? { ...i, title } : i)));
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-heading text-sm font-bold text-primary sm:text-base">
            Screenshot Aplikasi &amp; Dokumentasi PDF
          </h3>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            Unggah langsung (gambar JPG/PNG/WebP otomatis dikompresi WebP maks.{" "}
            {MAX_COMPRESSED_WIDTH}px, atau PDF dokumentasi maks. {MAX_PDF_MB}{" "}
            MB) maupun tempel URL gambar/PDF.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-primary-container px-2.5 py-0.5 font-code text-[11px] font-semibold text-secondary">
          {items.length} / {MAX_PROJECT_ATTACHMENTS} file
        </span>
      </div>

      {/* Upload Langsung + Tambah URL */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <label
            className={`flex h-full min-h-[76px] cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed px-4 py-3 text-center transition-colors ${
              remainingSlots <= 0 || uploading
                ? "cursor-not-allowed border-outline-variant/60 bg-surface-low/50 opacity-55"
                : "border-secondary/50 bg-primary-container/25 hover:border-secondary hover:bg-primary-container/40"
            }`}
          >
            <span className="text-xs font-semibold text-secondary">
              {uploading ? (
                <ButtonLoadingContent label="Memproses..." />
              ) : remainingSlots <= 0 ? (
                `Batas ${MAX_PROJECT_ATTACHMENTS} file tercapai`
              ) : (
                "↑ Upload Screenshot / PDF Langsung"
              )}
            </span>
            <span className="mt-0.5 text-[11px] text-on-surface-variant">
              Bisa pilih banyak file (sisa {remainingSlots} slot)
            </span>
            <input
              type="file"
              multiple
              disabled={remainingSlots <= 0 || uploading}
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => void handleFilesSelected(e)}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex flex-col justify-between gap-2 rounded-[12px] border border-outline-variant/80 bg-surface-low/60 p-3 lg:col-span-7">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <input
              type="text"
              value={urlInput}
              disabled={remainingSlots <= 0}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Tempel URL gambar atau PDF (https://...)"
              className="rounded-[9px] border border-outline-variant bg-surface-card px-3 py-1.5 font-code text-xs focus:border-secondary focus:outline-none sm:col-span-7 disabled:opacity-50"
            />
            <input
              type="text"
              value={titleInput}
              disabled={remainingSlots <= 0}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Judul / caption (opsional)"
              className="rounded-[9px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs focus:border-secondary focus:outline-none sm:col-span-5 disabled:opacity-50"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-on-surface-variant">
              URL berakhiran <code className="font-code">.pdf</code> otomatis
              dikenali sebagai dokumen PDF.
            </span>
            <button
              type="button"
              disabled={remainingSlots <= 0 || !urlInput.trim()}
              onClick={handleAddUrl}
              className="shrink-0 rounded-[9px] border border-secondary/50 bg-surface-card px-3 py-1.5 text-xs font-semibold text-secondary hover:border-secondary disabled:opacity-40"
            >
              + Tambah URL
            </button>
          </div>
        </div>
      </div>

      {statusMsg ? (
        <p
          role="status"
          className={`rounded-[9px] px-3 py-1.5 text-xs font-medium ${
            statusMsg.type === "success"
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
              : "bg-red-500/10 text-red-600 dark:text-red-400"
          }`}
        >
          {statusMsg.text}
        </p>
      ) : null}

      {/* Daftar Item Screenshot & PDF */}
      {items.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="flex items-center gap-3 rounded-[12px] border border-outline-variant/80 bg-surface-low/70 p-2.5"
            >
              {item.kind === "pdf" ? (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-14 w-16 shrink-0 flex-col items-center justify-center rounded-[8px] border border-red-500/30 bg-red-500/10 font-code text-[10px] font-bold text-red-600 dark:text-red-400"
                >
                  <span>PDF</span>
                  {item.sizeBytes ? (
                    <span className="text-[9px] font-normal opacity-80">
                      {formatFileSizeLabel(item.sizeBytes)}
                    </span>
                  ) : null}
                </a>
              ) : (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-14 w-16 shrink-0 overflow-hidden rounded-[8px] border border-outline-variant bg-surface-card"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt={item.title || `Screenshot ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </a>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => updateItemTitle(item.id, e.target.value)}
                  placeholder={
                    item.kind === "pdf"
                      ? "Judul dokumentasi PDF..."
                      : "Caption screenshot..."
                  }
                  className="w-full rounded-[7px] border border-outline-variant bg-surface-card px-2 py-1 text-xs font-medium focus:border-secondary focus:outline-none"
                />
                <p className="truncate font-code text-[10px] text-on-surface-variant">
                  {item.kind === "pdf" ? "Dokumen PDF" : "Screenshot"}
                  {item.sizeBytes
                    ? ` · ${formatFileSizeLabel(item.sizeBytes)}`
                    : ""}{" "}
                  · {item.url}
                </p>
              </div>

              <div className="flex shrink-0 flex-col gap-1">
                <div className="flex gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    title="Geser naik"
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-outline-variant bg-surface-card text-[11px] hover:border-secondary disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    title="Geser turun"
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-outline-variant bg-surface-card text-[11px] hover:border-secondary disabled:opacity-30"
                  >
                    ↓
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  title="Hapus file"
                  className="inline-flex h-6 w-full items-center justify-center rounded border border-outline-variant bg-surface-card text-[11px] text-red-600 hover:border-red-500/60 dark:text-red-400"
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </Card>
  );
}
