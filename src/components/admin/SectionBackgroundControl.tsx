"use client";

import { useState, type ChangeEvent } from "react";
import type {
  SectionBackgroundConfig,
  SectionBgType,
} from "@/components/public/SectionBackgroundWrapper";

interface SectionBackgroundControlProps {
  value: SectionBackgroundConfig;
  onChange: (next: SectionBackgroundConfig) => void;
  onFeedback?: (fb: { type: "success" | "error"; text: string } | null) => void;
}

export function SectionBackgroundControl({
  value,
  onChange,
  onFeedback,
}: SectionBackgroundControlProps) {
  const [uploading, setUploading] = useState(false);

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    onFeedback?.(null);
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
        onFeedback?.({
          type: "error",
          text: data.error ?? "Gagal mengunggah gambar background section.",
        });
      } else {
        onChange({
          ...value,
          bgType: "image",
          bgImageUrl: uploadedUrl,
        });
        onFeedback?.({
          type: "success",
          text: "Gambar background diperbarui di pratinjau. Klik 'Terapkan' untuk memublikasikan.",
        });
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="space-y-3 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-primary">Background Section</p>
        <div className="flex items-center gap-1 rounded-[9px] border border-outline-variant bg-surface-card p-0.5">
          {(
            [
              { id: "default", label: "Default Tema" },
              { id: "color", label: "Warna Solid" },
              { id: "image", label: "Gambar Background" },
            ] as Array<{ id: SectionBgType; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ ...value, bgType: opt.id })}
              className={`rounded-[7px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                value.bgType === opt.id
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:text-primary"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {value.bgType !== "default" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-xs font-semibold">
              Warna Background (Hex)
            </label>
            <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-2.5 py-1.5">
              <input
                type="color"
                value={
                  /^#[0-9a-fA-F]{6}$/.test(value.bgColor)
                    ? value.bgColor
                    : "#F8FAFC"
                }
                onChange={(e) =>
                  onChange({
                    ...value,
                    bgColor: e.target.value.toUpperCase(),
                  })
                }
                className="h-7 w-7 cursor-pointer rounded-[6px] border-0 bg-transparent p-0"
              />
              <input
                type="text"
                value={value.bgColor}
                onChange={(e) =>
                  onChange({ ...value, bgColor: e.target.value })
                }
                maxLength={7}
                placeholder="#F8FAFC"
                className="min-w-0 flex-1 bg-transparent font-code text-xs uppercase focus:outline-none"
              />
            </div>
          </div>

          {value.bgType === "image" ? (
            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Overlay Gelap Gambar ({value.bgOverlayOpacity}%)
              </label>
              <input
                type="range"
                min={0}
                max={85}
                value={value.bgOverlayOpacity}
                onChange={(e) =>
                  onChange({
                    ...value,
                    bgOverlayOpacity: Number(e.target.value),
                  })
                }
                className="mt-2 w-full accent-secondary"
              />
            </div>
          ) : null}
        </div>
      ) : (
        <p className="text-[11px] text-on-surface-variant">
          Menggunakan warna latar otomatis sesuai tema Terang / Gelap website.
        </p>
      )}

      {value.bgType === "image" ? (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <label className="block text-xs font-semibold">
              Gambar Background (URL atau Unggah JPG/PNG/WebP maks 2 MB)
            </label>
            <span className="font-code text-[11px] text-secondary">
              Rekomendasi: 1920 × 720 px
            </span>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <input
              type="text"
              value={value.bgImageUrl}
              onChange={(e) =>
                onChange({ ...value, bgImageUrl: e.target.value })
              }
              placeholder="/uploads/... atau https://..."
              className="min-w-0 flex-1 rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 font-code text-xs focus:border-secondary focus:outline-none"
            />
            <label className="inline-flex shrink-0 cursor-pointer items-center rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface hover:border-secondary hover:text-secondary">
              {uploading ? "Mengunggah..." : "Unggah"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={uploading}
                onChange={(e) => void handleImageUpload(e)}
              />
            </label>
            {value.bgImageUrl ? (
              <button
                type="button"
                title="Hapus gambar background"
                aria-label="Hapus gambar background"
                onClick={() => onChange({ ...value, bgImageUrl: "" })}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card text-red-600 hover:border-red-500/60 dark:text-red-400"
              >
                ✕
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
