"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Card } from "@/components/ui/Card";

interface SectionRow {
  id: string;
  key: string;
  name: string;
  type: string;
  position: string;
  sortOrder: number;
  isActive: boolean;
}

interface PageSectionManagerProps {
  initialSections: SectionRow[];
  canCustomHtml: boolean;
}

const TYPE_LABELS: Record<string, string> = {
  system_default: "Bawaan Sistem",
  banner_cta: "Template Banner CTA",
  content_grid: "Template Grid Konten",
  custom_html: "Kode HTML Aman (+ AI)",
};

function VisibilityIconButton({
  active,
  disabled,
  sectionName,
  onClick,
}: {
  active: boolean;
  disabled: boolean;
  sectionName: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={
        active
          ? `Nonaktifkan / sembunyikan "${sectionName}"`
          : `Aktifkan / tampilkan "${sectionName}"`
      }
      aria-label={
        active
          ? `Sembunyikan ${sectionName}`
          : `Tampilkan ${sectionName}`
      }
      aria-pressed={!active}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-[8px] border transition-colors disabled:opacity-40 ${
        active
          ? "border-emerald-500/40 bg-[var(--status-release-bg)] text-[var(--status-release)] hover:border-amber-500/60 hover:text-amber-600 dark:bg-teal-950/60 dark:text-teal-300"
          : "border-outline-variant bg-surface-card text-on-surface-variant hover:border-secondary hover:text-secondary"
      }`}
    >
      {active ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
          <line x1="2" y1="2" x2="22" y2="22" />
        </svg>
      )}
    </button>
  );
}

export function PageSectionManager({
  initialSections,
  canCustomHtml,
}: PageSectionManagerProps) {
  const router = useRouter();
  const [sections, setSections] = useState(initialSections);
  const [name, setName] = useState("");
  const [type, setType] = useState<"banner_cta" | "content_grid" | "custom_html">(
    "banner_cta"
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const creatingRef = useRef(false);

  const navbarSection = sections.find(
    (s) => s.key === "sys_navbar" || s.position === "layout_top"
  );
  const footerSection = sections.find(
    (s) => s.key === "sys_footer" || s.position === "layout_bottom"
  );
  const bodySections = sections.filter(
    (s) => s.id !== navbarSection?.id && s.id !== footerSection?.id
  );

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (creatingRef.current || busy) return;
    creatingRef.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/pages/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, type, position: "main" }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        section?: SectionRow;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.section) {
        setFeedback(data.error ?? "Gagal menyisipkan section tambahan.");
      } else {
        setSections((prev) => [...prev, data.section!]);
        setName("");
        setFeedback(
          `Section tambahan "${data.section.name}" dibuat dalam status Tersembunyi (Draft). Klik Pengaturan untuk mengedit lalu aktifkan saat siap tampil.`
        );
        router.refresh();
      }
    } finally {
      creatingRef.current = false;
      setBusy(false);
    }
  }

  async function handleToggle(id: string, nextActive: boolean) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/pages/sections/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toggleActive: nextActive }),
      });
      if (res.ok) {
        setSections((prev) =>
          prev.map((s) => (s.id === id ? { ...s, isActive: nextActive } : s))
        );
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleMoveBody(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= bodySections.length) return;
    const nextBody = [...bodySections];
    const [moved] = nextBody.splice(index, 1);
    nextBody.splice(targetIndex, 0, moved);

    const nextAll: SectionRow[] = [
      ...(navbarSection ? [navbarSection] : []),
      ...nextBody,
      ...(footerSection ? [footerSection] : []),
    ];
    setSections(nextAll);

    setBusy(true);
    try {
      await fetch("/api/admin/pages/sections/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: nextAll.map((s) => s.id) }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string, sectionName: string) {
    if (!window.confirm(`Hapus section tambahan "${sectionName}"?`)) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/pages/sections/${id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFeedback(data.error ?? "Gagal menghapus section.");
      } else {
        setSections((prev) => prev.filter((s) => s.id !== id));
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  function renderChromeRow(sec: SectionRow, positionLabel: string) {
    return (
      <div
        key={sec.id}
        className={`flex flex-wrap items-center justify-between gap-3 rounded-[14px] border px-4 py-3 transition-colors ${
          sec.isActive
            ? "border-secondary/35 bg-primary-container/25"
            : "border-dashed border-outline-variant/70 bg-surface-low/40 opacity-65"
        }`}
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-[6px] bg-secondary/15 px-2 py-0.5 font-code text-[10.5px] font-bold text-secondary">
              {positionLabel}
            </span>
            <p className="font-semibold text-on-surface">{sec.name}</p>
            <span className="rounded-full bg-primary-container px-2.5 py-0.5 text-[10.5px] font-semibold text-on-primary-container">
              Bawaan Sistem
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <VisibilityIconButton
            active={sec.isActive}
            disabled={busy}
            sectionName={sec.name}
            onClick={() => void handleToggle(sec.id, !sec.isActive)}
          />
          <Link
            href={`/admin/pages/sections/${sec.id}`}
            className="inline-flex h-8 items-center rounded-[8px] border border-outline-variant bg-surface-card px-3 text-xs font-semibold text-primary hover:border-secondary hover:text-secondary"
          >
            Pengaturan
          </Link>
          <span
            title="Komponen layout bawaan sistem tidak dapat dihapus"
            className="inline-flex h-8 items-center rounded-[8px] border border-outline-variant/60 bg-surface-card/60 px-2 font-code text-[10.5px] text-on-surface-variant select-none"
          >
            🔒
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. SUSUNAN HALAMAN (NAVBAR + SECTION LANDING PAGE + FOOTER) */}
      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-primary">
              Susunan Layout &amp; Section Landing Page ({sections.length})
            </h2>
            <p className="mt-0.5 text-xs text-on-surface-variant">
              Kelola <strong>Navbar</strong>, urutan section konten (
              <code className="font-code">↑ ↓</code>), dan{" "}
              <strong>Footer</strong>. Klik ikon mata untuk menyembunyikan /
              menampilkan section.
            </p>
          </div>
          <Link
            href="/"
            target="_blank"
            className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs font-semibold text-on-surface hover:border-secondary hover:text-secondary"
          >
            Lihat Landing Page ↗
          </Link>
        </div>

        <div className="space-y-2.5">
          {/* Navbar (Posisi Atas Tetap) */}
          {navbarSection ? renderChromeRow(navbarSection, "NAVBAR") : null}

          {/* Section Konten Utama (Dapat Digeser) */}
          {bodySections.map((sec, idx) => {
            const isSystem = sec.type === "system_default";
            return (
              <div
                key={sec.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-[14px] border px-4 py-3 transition-colors ${
                  sec.isActive
                    ? "border-outline-variant/80 bg-surface-low"
                    : "border-dashed border-outline-variant/70 bg-surface-low/40 opacity-65"
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-code text-xs font-bold text-secondary">
                      #{idx + 1}
                    </span>
                    <p className="font-semibold text-on-surface">{sec.name}</p>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                        isSystem
                          ? "bg-primary-container text-on-primary-container"
                          : "bg-[var(--status-update-bg)] text-[var(--status-update)] dark:bg-blue-950/60 dark:text-blue-300"
                      }`}
                    >
                      {TYPE_LABELS[sec.type] ?? sec.type}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy || idx === 0}
                    onClick={() => void handleMoveBody(idx, -1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-outline-variant bg-surface-card text-xs font-semibold hover:border-secondary disabled:opacity-30"
                    title="Geser ke atas"
                    aria-label={`Geser ${sec.name} ke atas`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={busy || idx === bodySections.length - 1}
                    onClick={() => void handleMoveBody(idx, 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-outline-variant bg-surface-card text-xs font-semibold hover:border-secondary disabled:opacity-30"
                    title="Geser ke bawah"
                    aria-label={`Geser ${sec.name} ke bawah`}
                  >
                    ↓
                  </button>
                  <VisibilityIconButton
                    active={sec.isActive}
                    disabled={busy}
                    sectionName={sec.name}
                    onClick={() => void handleToggle(sec.id, !sec.isActive)}
                  />
                  <Link
                    href={`/admin/pages/sections/${sec.id}`}
                    className="inline-flex h-8 items-center rounded-[8px] border border-outline-variant bg-surface-card px-3 text-xs font-semibold text-primary hover:border-secondary hover:text-secondary"
                  >
                    Pengaturan
                  </Link>
                  {isSystem ? (
                    <span
                      title="Section bawaan sistem tidak dapat dihapus"
                      className="inline-flex h-8 items-center rounded-[8px] border border-outline-variant/60 bg-surface-card/60 px-2 font-code text-[10.5px] text-on-surface-variant select-none"
                    >
                      🔒
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(sec.id, sec.name)}
                      className="inline-flex h-8 items-center rounded-[8px] border border-outline-variant bg-surface-card px-2.5 text-xs font-semibold text-red-600 hover:border-red-500/60 dark:text-red-400"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Footer (Posisi Bawah Tetap) */}
          {footerSection ? renderChromeRow(footerSection, "FOOTER") : null}
        </div>
      </Card>

      {/* 2. SISIPKAN SECTION TAMBAHAN (TEMPLATE SISTEM ATAU HTML + AI) */}
      <Card className="space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="font-heading text-lg font-bold text-primary">
            Sisipkan Section Tambahan
          </h2>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            Tambahkan blok dari template bawaan sistem atau buat blok{" "}
            <strong>Kode HTML Kustom</strong> dengan bantuan{" "}
            <strong>Gemini AI</strong>, lalu geser posisinya ke urutan mana pun
            di daftar atas.
          </p>
        </div>

        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
        >
          <div className="space-y-1 sm:col-span-6">
            <label htmlFor="sec-name" className="block text-xs font-semibold">
              Nama Section Tambahan *
            </label>
            <input
              id="sec-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: FAQ Layanan, Testimoni, atau Banner Promo"
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
            />
          </div>

          <div className="space-y-1 sm:col-span-4">
            <label htmlFor="sec-type" className="block text-xs font-semibold">
              Pilih Template / Mode
            </label>
            <select
              id="sec-type"
              value={type}
              onChange={(e) =>
                setType(
                  e.target.value as "banner_cta" | "content_grid" | "custom_html"
                )
              }
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
            >
              <option value="banner_cta">Template: Banner CTA &amp; Teks</option>
              <option value="content_grid">Template: Grid Kartu Konten</option>
              {canCustomHtml ? (
                <option value="custom_html">
                  Kode HTML Kustom (+ Generator AI)
                </option>
              ) : null}
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-[10px] bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:opacity-90 disabled:opacity-50"
            >
              + Tambah
            </button>
          </div>
        </form>

        {feedback ? (
          <p role="status" className="text-xs font-medium text-secondary">
            {feedback}
          </p>
        ) : null}
      </Card>
    </div>
  );
}
