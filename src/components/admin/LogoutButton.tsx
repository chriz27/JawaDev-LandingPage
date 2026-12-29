"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ButtonLoadingContent, SpinnerIcon } from "@/components/ui/SpinnerIcon";

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
    } finally {
      router.push("/meadmin");
      router.refresh();
    }
  }

  const logoutIcon = (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleLogout}
        disabled={loading}
        aria-busy={loading || undefined}
        aria-label="Keluar Sesi"
        title="Keluar Sesi"
        className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card text-on-surface transition-colors hover:border-red-500/60 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-60"
      >
        {loading ? <SpinnerIcon className="h-4 w-4" /> : logoutIcon}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      aria-busy={loading || undefined}
      className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface transition-colors hover:border-red-500/60 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-60"
    >
      {loading ? (
        <ButtonLoadingContent label="Memproses..." />
      ) : (
        <>
          {logoutIcon}
          <span>Keluar Sesi</span>
        </>
      )}
    </button>
  );
}
