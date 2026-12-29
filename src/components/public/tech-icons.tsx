import type { ReactNode } from "react";

export type TechIconKey =
  | "tailwind"
  | "code"
  | "sparkle"
  | "cloud"
  | "database"
  | "shield"
  | "cpu"
  | "globe"
  | "layers"
  | "terminal";

export interface TechCardData {
  name: string;
  desc: string;
  iconKey: TechIconKey;
  iconUrl?: string;
  iconColor?: string;
}

export function normalizeHexColor(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  return undefined;
}

export function resolveSimpleIconUrl(
  rawUrl: string,
  hexColor?: string
): string {
  return resolveExternalIconUrl(rawUrl, hexColor);
}

/**
 * Mengoptimalkan berbagai format URL/shorthand ikon SVG eksternal:
 * - Simple Icons CDN / slug (`https://cdn.simpleicons.org/react`)
 * - Iconify API (`https://api.iconify.design/lucide/rocket.svg`) + otomatis injeksi warna hex
 * - Link halaman Iconify (`https://icon-sets.iconify.design/lucide/rocket/`) atau shorthand `lucide:rocket`
 * - Link halaman Lucide (`https://lucide.dev/icons/sparkles`)
 * - Link file GitHub (`https://github.com/.../blob/...svg` -> `raw.githubusercontent.com`)
 * - URL gambar/SVG eksternal standar (`https://...` atau `/uploads/...`)
 */
export function resolveExternalIconUrl(
  rawInput: string,
  hexColor?: string
): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return "";
  const validHex = normalizeHexColor(hexColor);

  // 1. Shorthand Iconify: "lucide:rocket", "tabler:shield-check", "logos:nextjs-icon"
  const shorthandMatch = trimmed.match(/^([a-z0-9-]+):([a-z0-9-]+)$/i);
  if (shorthandMatch) {
    const [, prefix, name] = shorthandMatch;
    const base = `https://api.iconify.design/${prefix.toLowerCase()}/${name.toLowerCase()}.svg`;
    return validHex ? `${base}?color=%23${validHex.slice(1)}` : base;
  }

  // 2. Link halaman katalog Iconify: https://icon-sets.iconify.design/lucide/rocket/
  const iconifyPageMatch = trimmed.match(
    /^https?:\/\/icon-sets\.iconify\.design\/([a-z0-9-]+)\/([a-z0-9-]+)\/?/i
  );
  if (iconifyPageMatch) {
    const [, prefix, name] = iconifyPageMatch;
    const base = `https://api.iconify.design/${prefix.toLowerCase()}/${name.toLowerCase()}.svg`;
    return validHex ? `${base}?color=%23${validHex.slice(1)}` : base;
  }

  // 3. Link halaman katalog Lucide: https://lucide.dev/icons/sparkles
  const lucidePageMatch = trimmed.match(
    /^https?:\/\/lucide\.dev\/icons\/([a-z0-9-]+)\/?/i
  );
  if (lucidePageMatch) {
    const name = lucidePageMatch[1].toLowerCase();
    const base = `https://api.iconify.design/lucide/${name}.svg`;
    return validHex ? `${base}?color=%23${validHex.slice(1)}` : base;
  }

  // 4. Iconify API langsung: https://api.iconify.design/{prefix}/{name}.svg
  if (trimmed.startsWith("https://api.iconify.design/")) {
    try {
      const url = new URL(trimmed);
      if (validHex && !url.pathname.startsWith("/logos/")) {
        url.searchParams.set("color", validHex);
      }
      return url.toString();
    } catch {
      return trimmed;
    }
  }

  // 5. Simple Icons CDN
  if (trimmed.startsWith("https://cdn.simpleicons.org/")) {
    const match = trimmed.match(/^https:\/\/cdn\.simpleicons\.org\/([^/?#]+)/i);
    if (!match) return trimmed;
    const slug = match[1];
    return validHex
      ? `https://cdn.simpleicons.org/${slug}/${validHex.slice(1)}`
      : `https://cdn.simpleicons.org/${slug}`;
  }

  // 6. GitHub blob URL -> raw.githubusercontent.com
  const ghBlobMatch = trimmed.match(
    /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/i
  );
  if (ghBlobMatch) {
    return `https://raw.githubusercontent.com/${ghBlobMatch[1]}/${ghBlobMatch[2]}/${ghBlobMatch[3]}`;
  }

  // 7. URL standar https://, http://, atau lokal /uploads/...
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }

  // 8. Plain slug fallback -> Simple Icons CDN
  const cleanSlug = trimmed.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!cleanSlug) return "";
  return validHex
    ? `https://cdn.simpleicons.org/${cleanSlug}/${validHex.slice(1)}`
    : `https://cdn.simpleicons.org/${cleanSlug}`;
}

export const TECH_ICON_OPTIONS: Array<{ key: TechIconKey; label: string }> = [
  { key: "tailwind", label: "Desain / Tailwind" },
  { key: "code", label: "Kode / Framework" },
  { key: "sparkle", label: "AI / Sparkle" },
  { key: "cloud", label: "Cloud / Deploy" },
  { key: "database", label: "Database" },
  { key: "shield", label: "Keamanan / Shield" },
  { key: "cpu", label: "Engine / CPU" },
  { key: "globe", label: "Web / Globe" },
  { key: "layers", label: "Stack / Layers" },
  { key: "terminal", label: "CLI / Terminal" },
];

export const DEFAULT_TECH_ITEMS: TechCardData[] = [
  {
    name: "Tailwind CSS",
    desc: "Sistem desain responsif modern & dark mode konsisten.",
    iconKey: "tailwind",
  },
  {
    name: "Next.js & React",
    desc: "Arsitektur full-stack SSR cepat dan ramah SEO publik.",
    iconKey: "code",
  },
  {
    name: "Google Gemini AI",
    desc: "Asisten AI untuk eksplorasi arsitektur & produktivitas kode.",
    iconKey: "sparkle",
  },
  {
    name: "Vercel Cloud",
    desc: "Hosting gratis instan dengan edge network global & cron.",
    iconKey: "cloud",
  },
  {
    name: "Supabase Postgres",
    desc: "Database PostgreSQL terkelola dengan RLS & Cloud Storage.",
    iconKey: "database",
  },
  {
    name: "TypeScript & Prisma",
    desc: "Keamanan tipe end-to-end & query database anti-SQLi.",
    iconKey: "shield",
  },
];

export function renderTechIcon(iconKey: TechIconKey): ReactNode {
  switch (iconKey) {
    case "tailwind":
      return (
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden="true">
          <path d="M12 6c-2.67 0-4.33 1.33-5 4 1-1.33 2.17-1.83 3.5-1.5.76.19 1.31.74 1.91 1.35C13.4 10.84 14.54 12 17 12c2.67 0 4.33-1.33 5-4-1 1.33-2.17 1.83-3.5 1.5-.76-.19-1.31-.74-1.91-1.35C15.6 7.16 14.46 6 12 6Zm-5 6c-2.67 0-4.33 1.33-5 4 1-1.33 2.17-1.83 3.5-1.5.76.19 1.31.74 1.91 1.35C8.4 16.84 9.54 18 12 18c2.67 0 4.33-1.33 5-4-1 1.33-2.17 1.83-3.5 1.5-.76-.19-1.31-.74-1.91-1.35C10.6 13.16 9.46 12 7 12Z" />
        </svg>
      );
    case "code":
      return (
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      );
    case "sparkle":
      return (
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden="true">
          <path d="M12 2c.6 4.7 4.3 8.4 9 9-4.7.6-8.4 4.3-9 9-.6-4.7-4.3-8.4-9-9 4.7-.6 8.4-4.3 9-9Z" />
        </svg>
      );
    case "cloud":
      return (
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden="true">
          <path d="M12 4 21 20H3L12 4Z" />
        </svg>
      );
    case "database":
      return (
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
          <ellipse cx="12" cy="5" rx="9" ry="3" />
          <path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5" />
          <path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3" />
        </svg>
      );
    case "shield":
      return (
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "cpu":
      return (
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <rect x="9" y="9" width="6" height="6" />
          <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" />
        </svg>
      );
    case "globe":
      return (
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z" />
        </svg>
      );
    case "layers":
      return (
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
        </svg>
      );
    case "terminal":
      return (
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </svg>
      );
  }
}

export function TechIconBadge({
  iconKey,
  iconUrl,
  iconColor,
  size = "lg",
}: {
  iconKey: TechIconKey;
  iconUrl?: string;
  iconColor?: string;
  size?: "sm" | "lg";
}) {
  const trimmedUrl = iconUrl?.trim() || "";
  const validHex = normalizeHexColor(iconColor);

  const boxClass =
    size === "sm"
      ? "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant/70 bg-surface-low"
      : "mb-4 inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] border border-outline-variant/70 bg-surface-low shadow-2xs";

  if (trimmedUrl) {
    const finalUrl = resolveSimpleIconUrl(trimmedUrl, validHex);
    return (
      <span className={boxClass}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={finalUrl}
          alt=""
          loading="lazy"
          className={
            size === "sm"
              ? "h-5 w-5 object-contain"
              : "h-8 w-8 object-contain"
          }
        />
      </span>
    );
  }

  return (
    <span style={{ color: validHex ?? "#2563EB" }} className={boxClass}>
      <span className={size === "sm" ? "scale-75" : ""}>
        {renderTechIcon(iconKey)}
      </span>
    </span>
  );
}
