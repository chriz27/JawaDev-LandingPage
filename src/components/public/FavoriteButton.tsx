"use client";

import { useEffect, useState } from "react";

interface FavoriteButtonProps {
  targetType: "project" | "article";
  targetId: string;
  initialCount: number;
}

const STORAGE_KEY = "jawadev-favorites";

function readStoredIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function FavoriteButton({
  targetType,
  targetId,
  initialCount,
}: FavoriteButtonProps) {
  const compositeKey = `${targetType}:${targetId}`;
  const [favorited, setFavorited] = useState(false);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFavorited(readStoredIds().includes(compositeKey));
  }, [compositeKey]);

  async function toggleFavorite() {
    if (busy) return;
    const nextState = !favorited;
    setFavorited(nextState);
    setCount((prev) => Math.max(0, prev + (nextState ? 1 : -1)));
    setBusy(true);

    try {
      const current = readStoredIds().filter((id) => id !== compositeKey);
      if (nextState) current.push(compositeKey);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }

    try {
      const res = await fetch("/api/public/favorite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          action: nextState ? "add" : "remove",
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { count?: number };
        if (typeof data.count === "number") {
          setCount(data.count);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggleFavorite}
      disabled={busy}
      aria-pressed={favorited}
      aria-label={favorited ? "Hapus dari favorit" : "Simpan ke favorit"}
      className={`inline-flex items-center gap-1.5 rounded-[12px] border px-3 py-2 text-xs font-semibold transition-colors ${
        favorited
          ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
          : "border-outline-variant bg-surface-card text-on-surface-variant hover:border-secondary hover:text-secondary"
      }`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill={favorited ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </svg>
      <span>{count}</span>
    </button>
  );
}
