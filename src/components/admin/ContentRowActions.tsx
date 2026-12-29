"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface ContentRowActionsProps {
  resource: "projects" | "articles";
  id: string;
  slug: string;
  title: string;
  publishStatus: string;
  canWrite: boolean;
  canTrash: boolean;
  canHardDelete: boolean;
}

export function ContentRowActions({
  resource,
  id,
  slug,
  title,
  publishStatus,
  canWrite,
  canTrash,
  canHardDelete,
}: ContentRowActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const publicHref =
    resource === "projects" ? `/proyek/${slug}` : `/blog/${slug}`;
  const editHref = `/admin/${resource}/${id}/edit`;

  async function handleDuplicate() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/${resource}/${id}/duplicate`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        alert(data.error ?? "Gagal menduplikasi konten.");
      } else {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleTrash() {
    if (!window.confirm(`Pindahkan "${title}" ke Trash?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/${resource}/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        alert(data.error ?? "Gagal memindahkan ke Trash.");
      } else {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/${resource}/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        alert(data.error ?? "Gagal memulihkan konten.");
      } else {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleHardDelete() {
    if (
      !window.confirm(
        `HAPUS PERMANEN "${title}"? Aksi ini tidak dapat dibatalkan!`
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/${resource}/${id}?hard=true`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        alert(data.error ?? "Gagal menghapus permanen.");
      } else {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {publishStatus === "publish" ? (
        <Link
          href={publicHref}
          target="_blank"
          className="rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-semibold text-on-surface hover:border-secondary hover:text-secondary"
        >
          Lihat
        </Link>
      ) : null}

      {canWrite && publishStatus !== "trash" ? (
        <>
          <Link
            href={editHref}
            className="rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-semibold text-primary hover:border-secondary hover:text-secondary"
          >
            Edit
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={handleDuplicate}
            className="rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-semibold text-on-surface-variant hover:border-secondary hover:text-secondary disabled:opacity-40"
          >
            Duplikasi
          </button>
        </>
      ) : null}

      {publishStatus === "trash" ? (
        <>
          {canTrash ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleRestore}
              className="rounded-[8px] border border-emerald-500/50 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 disabled:opacity-40"
            >
              Pulihkan
            </button>
          ) : null}
          {canHardDelete ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleHardDelete}
              className="rounded-[8px] border border-red-500/60 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-700 dark:text-red-300 disabled:opacity-40"
            >
              Hapus Permanen
            </button>
          ) : null}
        </>
      ) : canTrash ? (
        <button
          type="button"
          disabled={busy}
          onClick={handleTrash}
          className="rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-semibold text-red-600 hover:border-red-500/60 dark:text-red-400 disabled:opacity-40"
        >
          Trash
        </button>
      ) : null}
    </div>
  );
}
