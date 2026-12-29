"use client";

import Link from "next/link";
import { useState } from "react";

const DEFAULT_NAV_LINKS = [
  { href: "/#beranda", label: "Beranda" },
  { href: "/#proyek", label: "Proyek" },
  { href: "/#teknologi", label: "Teknologi" },
  { href: "/#kolaborasi", label: "Kolaborasi" },
  { href: "/#artikel", label: "Artikel" },
  { href: "/#kontak", label: "Kontak" },
];

export function MobileNavMenu({
  links = DEFAULT_NAV_LINKS,
}: {
  links?: Array<{
    href: string;
    label: string;
    isDefault?: boolean;
    target?: "_self" | "_blank";
  }>;
}) {
  const [open, setOpen] = useState(false);

  if (links.length === 0) return null;

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? "Tutup menu navigasi" : "Buka menu navigasi"}
        className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] border border-outline-variant bg-surface-card text-on-surface transition-colors hover:border-secondary hover:text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
      >
        {open ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        )}
      </button>

      {open ? (
        <div className="absolute inset-x-0 top-16 z-40 border-b border-outline-variant bg-surface-card px-4 py-4 shadow-lg">
          <nav aria-label="Navigasi mobile" className="flex flex-col gap-1">
            {links.map((item, idx) => {
              const isExternalUrl =
                item.href.startsWith("http://") ||
                item.href.startsWith("https://");
              const openNewTab =
                !item.isDefault &&
                (item.target ? item.target === "_blank" : isExternalUrl);
              const cls =
                "flex items-center justify-between rounded-[12px] px-3.5 py-2.5 text-sm font-semibold text-on-surface transition-colors hover:bg-surface-low hover:text-secondary";

              if (isExternalUrl || openNewTab) {
                return (
                  <a
                    key={`${item.label}-${item.href}-${idx}`}
                    href={item.href}
                    target={openNewTab ? "_blank" : "_self"}
                    rel={openNewTab ? "noopener noreferrer" : undefined}
                    onClick={() => setOpen(false)}
                    className={cls}
                  >
                    <span>{item.label}</span>
                    {openNewTab ? (
                      <span className="text-xs opacity-60">↗</span>
                    ) : null}
                  </a>
                );
              }

              return (
                <Link
                  key={`${item.label}-${item.href}-${idx}`}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cls}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      ) : null}
    </div>
  );
}
