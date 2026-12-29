"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import {
  formatFileSizeLabel,
  type ProjectAttachmentItem,
} from "@/lib/cms/project-attachments";

interface ProjectAttachmentsGalleryProps {
  items: ProjectAttachmentItem[];
  projectTitle: string;
}

export function ProjectAttachmentsGallery({
  items,
  projectTitle,
}: ProjectAttachmentsGalleryProps) {
  const images = items.filter((i) => i.kind === "image");
  const pdfs = items.filter((i) => i.kind === "pdf");
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    if (lightboxIdx === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setLightboxIdx(null);
      else if (e.key === "ArrowRight") {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev + 1) % images.length
        );
      } else if (e.key === "ArrowLeft") {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + images.length) % images.length
        );
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIdx, images.length]);

  if (items.length === 0) return null;

  return (
    <>
      {images.length > 0 ? (
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-xl font-bold text-primary">
              Screenshot Aplikasi
            </h2>
            <span className="font-code text-xs text-on-surface-variant">
              {images.length} gambar · klik untuk perbesar
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {images.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="group overflow-hidden rounded-[12px] border border-outline-variant/80 bg-surface-low text-left transition-colors hover:border-secondary"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-surface-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.title || `Screenshot ${projectTitle} #${idx + 1}`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                {img.title ? (
                  <p className="truncate px-3 py-2 text-xs font-medium text-on-surface">
                    {img.title}
                  </p>
                ) : null}
              </button>
            ))}
          </div>
        </Card>
      ) : null}

      {pdfs.length > 0 ? (
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-xl font-bold text-primary">
              Dokumentasi PDF
            </h2>
            <span className="font-code text-xs text-on-surface-variant">
              {pdfs.length} dokumen
            </span>
          </div>

          <div className="space-y-2.5">
            {pdfs.map((doc, idx) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-outline-variant/80 bg-surface-low px-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-red-500/30 bg-red-500/10 font-code text-xs font-bold text-red-600 dark:text-red-400">
                    PDF
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-on-surface">
                      {doc.title || `Dokumentasi ${projectTitle} #${idx + 1}`}
                    </p>
                    <p className="font-code text-[11px] text-on-surface-variant">
                      Dokumen PDF
                      {doc.sizeBytes
                        ? ` · ${formatFileSizeLabel(doc.sizeBytes)}`
                        : ""}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-[9px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs font-semibold text-on-surface hover:border-secondary hover:text-secondary"
                  >
                    Lihat PDF ↗
                  </a>
                  <a
                    href={doc.url}
                    download
                    className="rounded-[9px] bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary hover:opacity-90"
                  >
                    ↓ Unduh
                  </a>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {/* Lightbox Screenshot */}
      {lightboxIdx !== null && images[lightboxIdx] ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Screenshot"
          onClick={() => setLightboxIdx(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-5xl flex-col items-center gap-3"
          >
            <div className="flex w-full items-center justify-between text-xs text-white/90">
              <span className="truncate font-semibold">
                {images[lightboxIdx].title ||
                  `Screenshot ${lightboxIdx + 1} / ${images.length}`}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                className="rounded-[8px] border border-white/25 bg-black/50 px-3 py-1 font-code text-xs text-white hover:bg-white/15"
              >
                Tutup (Esc) ✕
              </button>
            </div>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={images[lightboxIdx].url}
              alt={images[lightboxIdx].title || projectTitle}
              className="max-h-[78vh] w-auto max-w-full rounded-[12px] border border-white/15 object-contain shadow-2xl"
            />

            {images.length > 1 ? (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx(
                      (lightboxIdx - 1 + images.length) % images.length
                    )
                  }
                  className="rounded-[9px] border border-white/25 bg-black/50 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
                >
                  ← Sebelumnya
                </button>
                <span className="font-code text-xs text-white/80">
                  {lightboxIdx + 1} / {images.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx((lightboxIdx + 1) % images.length)
                  }
                  className="rounded-[9px] border border-white/25 bg-black/50 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
                >
                  Berikutnya →
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
