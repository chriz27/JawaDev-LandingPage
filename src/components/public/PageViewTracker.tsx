"use client";

import { useEffect } from "react";

interface PageViewTrackerProps {
  path: string;
  targetType?: "page" | "project" | "article";
  targetId?: string;
}

/**
 * Pencatat kunjungan ringan non-blocking (keepalive) untuk halaman publik.
 */
export function PageViewTracker({
  path,
  targetType = "page",
  targetId,
}: PageViewTrackerProps) {
  useEffect(() => {
    const payload = JSON.stringify({ path, targetType, targetId });
    fetch("/api/public/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => {
      // Abaikan error jaringan
    });
  }, [path, targetType, targetId]);

  return null;
}
