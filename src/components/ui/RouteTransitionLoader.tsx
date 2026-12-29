"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GradientSpinner } from "@/components/ui/GradientSpinner";

export function RouteTransitionLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);
  const showDelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeAnchorRef = useRef<HTMLAnchorElement | null>(null);

  function clearActiveAnchor() {
    if (activeAnchorRef.current) {
      activeAnchorRef.current.classList.remove("btn-nav-pending");
      activeAnchorRef.current.removeAttribute("aria-busy");
      activeAnchorRef.current = null;
    }
  }

  function clearTimers() {
    if (showDelayRef.current) {
      clearTimeout(showDelayRef.current);
      showDelayRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }

  // Hentikan animasi segera setelah route / query berubah
  useEffect(() => {
    clearTimers();
    clearActiveAnchor();
    setNavigating(false);
  }, [pathname, searchParams]);

  // Deteksi klik pada tautan navigasi internal Next.js
  useEffect(() => {
    function stopNavigating() {
      clearTimers();
      clearActiveAnchor();
      setNavigating(false);
    }

    function handleClick(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href) return;
      if (
        anchor.target === "_blank" ||
        anchor.hasAttribute("download") ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        href.startsWith("javascript:") ||
        href.startsWith("/api/")
      ) {
        return;
      }

      let destUrl: URL;
      try {
        destUrl = new URL(href, window.location.href);
      } catch {
        return;
      }

      // Hanya untuk navigasi internal ke URL yang berbeda
      if (destUrl.origin !== window.location.origin) return;
      if (
        destUrl.pathname === window.location.pathname &&
        destUrl.search === window.location.search
      ) {
        return;
      }

      clearTimers();
      clearActiveAnchor();

      // Tampilkan animasi loading lingkaran kecil di dalam tombol/link secara instan (0ms)
      // kecuali jika elemen adalah pembungkus kartu gambar/heading besar atau sudah dikelola React sendiri
      const hasCustomPending = anchor.hasAttribute("data-self-loading");
      const isLargeMediaCard = Boolean(
        anchor.querySelector("img, picture, h1, h2, h3, article")
      );
      if (!hasCustomPending && !isLargeMediaCard) {
        anchor.classList.add("btn-nav-pending");
        anchor.setAttribute("aria-busy", "true");
        activeAnchorRef.current = anchor;
      }

      // Tampilkan spinner tengah hanya jika perpindahan butuh > 350ms
      showDelayRef.current = setTimeout(() => {
        setNavigating(true);
      }, 350);
      // Pengaman otomatis agar spinner tidak pernah tersangkut
      safetyTimerRef.current = setTimeout(() => {
        clearActiveAnchor();
        setNavigating(false);
      }, 5000);
    }

    document.addEventListener("click", handleClick, false);
    window.addEventListener("popstate", stopNavigating);
    window.addEventListener("pageshow", stopNavigating);
    return () => {
      document.removeEventListener("click", handleClick, false);
      window.removeEventListener("popstate", stopNavigating);
      window.removeEventListener("pageshow", stopNavigating);
      clearTimers();
      clearActiveAnchor();
    };
  }, []);

  if (!navigating) return null;

  return (
    <div
      aria-label="Memuat halaman berikutnya"
      className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center transition-opacity duration-150"
    >
      <GradientSpinner size="lg" />
    </div>
  );
}
