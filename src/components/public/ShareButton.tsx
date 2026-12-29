"use client";

import { useState } from "react";

interface ShareButtonProps {
  title: string;
  path?: string;
  compact?: boolean;
}

export function ShareButton({ title, path, compact = false }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const url = path
      ? `${window.location.origin}${path}`
      : window.location.href;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // Pengguna membatalkan dialog share atau fallback ke clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback tidak tersedia
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={`Bagikan tautan ${title}`}
      className="inline-flex items-center gap-1.5 rounded-[12px] border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface-variant transition-colors hover:border-secondary hover:text-secondary"
    >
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
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
      </svg>
      {!compact ? <span>{copied ? "Tautan Disalin!" : "Bagikan"}</span> : null}
    </button>
  );
}
