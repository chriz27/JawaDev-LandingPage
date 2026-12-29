"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ButtonLoadingContent } from "@/components/ui/SpinnerIcon";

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

type PendingAction =
  | "edit"
  | "duplicate"
  | "trash"
  | "restore"
  | "hard_delete"
  | null;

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
  const pathname = usePathname();
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const busy = pendingAction !== null;

  useEffect(() => {
    setPendingAction(null);
  }, [pathname]);

  const publicHref =
    resource === "projects" ? `/proyek/${slug}` : `/blog/${slug}`;
  const editHref = `/admin/${resource}/${id}/edit`;

  async function handleDuplicate() {
    setPendingAction("duplicate");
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
      setPendingAction(null);
    }
  }

  async function handleTrash() {
    if (!window.confirm(`Pindahkan "${title}" ke Trash?`)) return;
    setPendingAction("trash");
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
      setPendingAction(null);
    }
  }

  async function handleRestore() {
    setPendingAction("restore");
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
      setPendingAction(null);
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
    setPendingAction("hard_delete");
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
      setPendingAction(null);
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
            data-self-loading="true"
            aria-busy={pendingAction === "edit" || undefined}
            onClick={() => setPendingAction("edit")}
            className={`inline-flex items-center justify-center rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-semibold text-primary hover:border-secondary hover:text-secondary ${
              busy && pendingAction !== "edit"
                ? "pointer-events-none opacity-45"
                : pendingAction === "edit"
                  ? "pointer-events-none opacity-80"
                  : ""
            }`}
          >
            {pendingAction === "edit" ? (
              <ButtonLoadingContent
                label="Memproses..."
                spinnerClassName="h-3 w-3"
              />
            ) : (
              "Edit"
            )}
          </Link>
          <button
            type="button"
            disabled={busy}
            aria-busy={pendingAction === "duplicate" || undefined}
            onClick={handleDuplicate}
            className="inline-flex items-center justify-center rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-semibold text-on-surface-variant hover:border-secondary hover:text-secondary disabled:opacity-50"
          >
            {pendingAction === "duplicate" ? (
              <ButtonLoadingContent
                label="Memproses..."
                spinnerClassName="h-3 w-3"
              />
            ) : (
              "Duplikasi"
            )}
          </button>
        </>
      ) : null}

      {publishStatus === "trash" ? (
        <>
          {canTrash ? (
            <button
              type="button"
              disabled={busy}
              aria-busy={pendingAction === "restore" || undefined}
              onClick={handleRestore}
              className="inline-flex items-center justify-center rounded-[8px] border border-emerald-500/50 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 disabled:opacity-50"
            >
              {pendingAction === "restore" ? (
                <ButtonLoadingContent
                  label="Memproses..."
                  spinnerClassName="h-3 w-3"
                />
              ) : (
                "Pulihkan"
              )}
            </button>
          ) : null}
          {canHardDelete ? (
            <button
              type="button"
              disabled={busy}
              aria-busy={pendingAction === "hard_delete" || undefined}
              onClick={handleHardDelete}
              className="inline-flex items-center justify-center rounded-[8px] border border-red-500/60 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-700 dark:text-red-300 disabled:opacity-50"
            >
              {pendingAction === "hard_delete" ? (
                <ButtonLoadingContent
                  label="Memproses..."
                  spinnerClassName="h-3 w-3"
                />
              ) : (
                "Hapus Permanen"
              )}
            </button>
          ) : null}
        </>
      ) : canTrash ? (
        <button
          type="button"
          disabled={busy}
          aria-busy={pendingAction === "trash" || undefined}
          onClick={handleTrash}
          className="inline-flex items-center justify-center rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-semibold text-red-600 hover:border-red-500/60 dark:text-red-400 disabled:opacity-50"
        >
          {pendingAction === "trash" ? (
            <ButtonLoadingContent
              label="Memproses..."
              spinnerClassName="h-3 w-3"
            />
          ) : (
            "Trash"
          )}
        </button>
      ) : null}
    </div>
  );
}
