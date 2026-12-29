import Link from "next/link";
import { MobileNavMenu } from "@/components/public/MobileNavMenu";
import { normalizeHexColor } from "@/components/public/tech-icons";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export type NavbarLinkTarget = "_self" | "_blank";
export type NavbarLinkKind = "default" | "custom_section" | "external";

export interface CustomNavbarSectionMeta {
  key: string;
  name: string;
  isActive: boolean;
}

export interface NavbarLinkItem {
  label: string;
  href: string;
  kind?: NavbarLinkKind;
  isDefault?: boolean;
  sectionKey?: string;
  showInNavbar?: boolean;
  target?: NavbarLinkTarget;
}

export interface NavbarSectionConfig {
  subtitle: string;
  showThemeToggle: boolean;
  showGithubButton: boolean;
  githubLabel: string;
  bgType: "default" | "color";
  bgColor: string;
  textColor: string;
  buttonBgColor: string;
  buttonTextColor: string;
  links: NavbarLinkItem[];
}

export const DEFAULT_NAVBAR_LINKS: NavbarLinkItem[] = [
  {
    label: "Beranda",
    href: "/#beranda",
    kind: "default",
    isDefault: true,
    sectionKey: "sys_hero",
    showInNavbar: true,
    target: "_self",
  },
  {
    label: "Proyek",
    href: "/#proyek",
    kind: "default",
    isDefault: true,
    sectionKey: "sys_projects",
    showInNavbar: true,
    target: "_self",
  },
  {
    label: "Teknologi",
    href: "/#teknologi",
    kind: "default",
    isDefault: true,
    sectionKey: "sys_tech",
    showInNavbar: true,
    target: "_self",
  },
  {
    label: "Kolaborasi",
    href: "/#kolaborasi",
    kind: "default",
    isDefault: true,
    sectionKey: "sys_partners",
    showInNavbar: true,
    target: "_self",
  },
  {
    label: "Artikel",
    href: "/#artikel",
    kind: "default",
    isDefault: true,
    sectionKey: "sys_articles",
    showInNavbar: true,
    target: "_self",
  },
  {
    label: "Kontak",
    href: "/#kontak",
    kind: "default",
    isDefault: true,
    sectionKey: "sys_contact",
    showInNavbar: true,
    target: "_self",
  },
];

const DEFAULT_LINK_BY_HREF = new Map(
  DEFAULT_NAVBAR_LINKS.map((d) => [d.href, d])
);
const DEFAULT_LINK_BY_SECTION = new Map(
  DEFAULT_NAVBAR_LINKS.map((d) => [d.sectionKey!, d])
);

export const DEFAULT_NAVBAR_CONFIG: NavbarSectionConfig = {
  subtitle: "open-source lab",
  showThemeToggle: true,
  showGithubButton: true,
  githubLabel: "GitHub Publik",
  bgType: "default",
  bgColor: "#FFFFFF",
  textColor: "",
  buttonBgColor: "",
  buttonTextColor: "",
  links: DEFAULT_NAVBAR_LINKS,
};

/**
 * Menormalkan daftar menu navbar:
 * - Memastikan seluruh 6 menu bawaan selalu ada (tidak bisa hilang/dihapus).
 * - Menyinkronkan seluruh section tambahan dari Kelola Halaman (`customSections`)
 *   secara otomatis (termasuk tautan `/#${sec.key}` & status `showInNavbar`).
 * - Mempertahankan semua menu Link Eksternal tambahan (`_blank` / `_self`).
 */
export function normalizeNavbarLinks(
  rawLinks: unknown,
  customSections: CustomNavbarSectionMeta[] = []
): NavbarLinkItem[] {
  const customByKey = new Map(customSections.map((s) => [s.key, s]));
  const parsed: NavbarLinkItem[] = [];
  const seenDefaultKeys = new Set<string>();
  const seenCustomKeys = new Set<string>();

  if (Array.isArray(rawLinks)) {
    for (const raw of rawLinks) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
      const obj = raw as Record<string, unknown>;
      const label = typeof obj.label === "string" ? obj.label.trim() : "";
      const href = typeof obj.href === "string" ? obj.href.trim() : "";
      if (!label || !href) continue;

      const rawSecKey =
        typeof obj.sectionKey === "string" ? obj.sectionKey.trim() : "";
      const matchedDefault =
        (rawSecKey ? DEFAULT_LINK_BY_SECTION.get(rawSecKey) : undefined) ??
        DEFAULT_LINK_BY_HREF.get(href) ??
        (href === "/" && obj.isDefault !== false
          ? DEFAULT_LINK_BY_SECTION.get("sys_hero")
          : undefined) ??
        (href === "/blog" && obj.isDefault !== false
          ? DEFAULT_LINK_BY_SECTION.get("sys_articles")
          : undefined);

      if (matchedDefault && matchedDefault.sectionKey) {
        if (seenDefaultKeys.has(matchedDefault.sectionKey)) continue;
        seenDefaultKeys.add(matchedDefault.sectionKey);
        parsed.push({
          label,
          href: matchedDefault.href,
          kind: "default",
          isDefault: true,
          sectionKey: matchedDefault.sectionKey,
          showInNavbar: true,
          target: "_self",
        });
        continue;
      }

      // Cek apakah item ini adalah menu Section Tambahan
      const inferredCustomKey =
        rawSecKey ||
        (href.startsWith("/#") ? href.slice(2).trim() : "");
      if (obj.kind === "custom_section" || (inferredCustomKey && customByKey.has(inferredCustomKey))) {
        const secMeta = customByKey.get(inferredCustomKey);
        // Jika section tambahan sudah dihapus dari DB, buang otomatis dari Navbar
        if (!secMeta) continue;
        if (seenCustomKeys.has(secMeta.key)) continue;
        seenCustomKeys.add(secMeta.key);
        parsed.push({
          label,
          href: `/#${secMeta.key}`,
          kind: "custom_section",
          isDefault: false,
          sectionKey: secMeta.key,
          showInNavbar: obj.showInNavbar !== false,
          target: "_self",
        });
        continue;
      }

      const target: NavbarLinkTarget =
        obj.target === "_self" ? "_self" : "_blank";
      parsed.push({
        label,
        href,
        kind: "external",
        isDefault: false,
        showInNavbar: obj.showInNavbar !== false,
        target,
      });
    }
  }

  // Pastikan 6 menu default selalu ada
  const missingDefaults = DEFAULT_NAVBAR_LINKS.filter(
    (d) => d.sectionKey && !seenDefaultKeys.has(d.sectionKey)
  ).map((d) => ({ ...d }));

  // Tambahkan section tambahan baru yang belum tercatat di daftar link Navbar
  const missingCustoms: NavbarLinkItem[] = customSections
    .filter((s) => !seenCustomKeys.has(s.key))
    .map((s) => ({
      label: s.name,
      href: `/#${s.key}`,
      kind: "custom_section",
      isDefault: false,
      sectionKey: s.key,
      showInNavbar: true,
      target: "_self",
    }));

  return [...missingDefaults, ...parsed, ...missingCustoms];
}

export function resolveVisibleNavbarLinks(
  links: NavbarLinkItem[],
  activeSectionKeys?: Record<string, boolean>
): NavbarLinkItem[] {
  return links.filter((item) => {
    if (item.kind === "custom_section" || (!item.isDefault && item.sectionKey)) {
      if (item.showInNavbar === false) return false;
      if (activeSectionKeys && item.sectionKey) {
        return activeSectionKeys[item.sectionKey] === true;
      }
      return true;
    }
    if ((item.kind === "default" || item.isDefault) && item.sectionKey) {
      if (activeSectionKeys) {
        return activeSectionKeys[item.sectionKey] !== false;
      }
      return true;
    }
    if (item.showInNavbar === false) return false;
    return true;
  });
}

export function parseNavbarSectionConfig(
  contentJson: Record<string, unknown>,
  customSections: CustomNavbarSectionMeta[] = []
): NavbarSectionConfig {
  return {
    subtitle:
      typeof contentJson.subtitle === "string"
        ? contentJson.subtitle.trim()
        : DEFAULT_NAVBAR_CONFIG.subtitle,
    showThemeToggle: contentJson.showThemeToggle !== false,
    showGithubButton: contentJson.showGithubButton !== false,
    githubLabel:
      typeof contentJson.githubLabel === "string" &&
      contentJson.githubLabel.trim()
        ? contentJson.githubLabel.trim()
        : DEFAULT_NAVBAR_CONFIG.githubLabel,
    bgType: contentJson.bgType === "color" ? "color" : "default",
    bgColor:
      normalizeHexColor(
        typeof contentJson.bgColor === "string"
          ? contentJson.bgColor
          : undefined
      ) ?? DEFAULT_NAVBAR_CONFIG.bgColor,
    textColor:
      normalizeHexColor(
        typeof contentJson.textColor === "string"
          ? contentJson.textColor
          : undefined
      ) ?? "",
    buttonBgColor:
      normalizeHexColor(
        typeof contentJson.buttonBgColor === "string"
          ? contentJson.buttonBgColor
          : undefined
      ) ?? "",
    buttonTextColor:
      normalizeHexColor(
        typeof contentJson.buttonTextColor === "string"
          ? contentJson.buttonTextColor
          : undefined
      ) ?? "",
    links: normalizeNavbarLinks(contentJson.links, customSections),
  };
}

interface PublicNavbarViewProps {
  config: NavbarSectionConfig;
  siteName: string;
  logoUrl: string;
  githubUrl?: string;
  activeSectionKeys?: Record<string, boolean>;
  previewMode?: boolean;
  forceMobileLayout?: boolean;
}

export function resolveNavbarGithubUrl(rawUrl?: string): string {
  const trimmed = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return trimmed;
    }
    return "";
  } catch {
    return "";
  }
}

export function shouldShowNavbarGithubButton(
  showGithubButton: boolean,
  githubUrl?: string
): boolean {
  return showGithubButton && Boolean(resolveNavbarGithubUrl(githubUrl));
}

export function PublicNavbarView({
  config,
  siteName,
  logoUrl,
  githubUrl = "",
  activeSectionKeys,
  previewMode = false,
  forceMobileLayout = false,
}: PublicNavbarViewProps) {
  const visibleLinks = resolveVisibleNavbarLinks(
    config.links,
    activeSectionKeys
  );
  const resolvedGithubUrl = resolveNavbarGithubUrl(githubUrl);
  const showGithubBtn = shouldShowNavbarGithubButton(
    config.showGithubButton,
    resolvedGithubUrl
  );
  const customBg = config.bgType === "color" ? config.bgColor : undefined;
  const customText = config.textColor || undefined;
  const customBtnStyle =
    config.buttonBgColor || config.buttonTextColor
      ? {
          ...(config.buttonBgColor
            ? { backgroundColor: config.buttonBgColor }
            : {}),
          ...(config.buttonTextColor ? { color: config.buttonTextColor } : {}),
        }
      : undefined;

  const githubIcon = (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4 w-4 fill-current"
    >
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.26 5.67.42.36.79 1.06.79 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );

  return (
    <header
      style={{
        ...(customBg ? { backgroundColor: customBg } : {}),
        ...(customText ? { color: customText } : {}),
      }}
      className={`${
        previewMode ? "relative w-full" : "sticky top-0 z-30"
      } border-b border-outline-variant/70 ${
        customBg ? "" : "bg-surface-card/90 backdrop-blur-md"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {previewMode ? (
          <div className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-outline-variant bg-white p-1 shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoUrl || "/images/brand/jawadev-logo.png"}
                alt={`Logo ${siteName}`}
                className="h-7 w-auto max-w-full object-contain"
              />
            </span>
            <span className="flex flex-col leading-tight">
              <span
                style={customText ? { color: customText } : undefined}
                className={`font-heading text-base font-bold tracking-tight ${
                  customText ? "" : "text-primary"
                }`}
              >
                {siteName}
              </span>
              {config.subtitle ? (
                <span
                  style={
                    customText
                      ? { color: customText, opacity: 0.78 }
                      : undefined
                  }
                  className={`font-code text-[11px] font-medium ${
                    customText ? "" : "text-on-surface-variant"
                  }`}
                >
                  {config.subtitle}
                </span>
              ) : null}
            </span>
          </div>
        ) : (
          <BrandLogo
            href="/"
            name={siteName}
            logoUrl={logoUrl}
            subtitle={config.subtitle || undefined}
          />
        )}

        {visibleLinks.length > 0 && !forceMobileLayout ? (
          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-1 lg:flex"
          >
            {visibleLinks.map((item, idx) => {
              const isExternalUrl =
                item.href.startsWith("http://") ||
                item.href.startsWith("https://");
              const openNewTab =
                item.kind === "external" &&
                (item.target ? item.target === "_blank" : isExternalUrl);

              const cls = `inline-flex items-center gap-1 rounded-[10px] px-3 py-2 text-sm font-medium transition-colors ${
                customText
                  ? "hover:opacity-75"
                  : idx === 0
                    ? "text-on-surface hover:bg-surface-low hover:text-secondary"
                    : "text-on-surface-variant hover:bg-surface-low hover:text-secondary"
              }`;

              if (previewMode) {
                return (
                  <span
                    key={`${item.label}-${idx}`}
                    style={customText ? { color: customText } : undefined}
                    className={cls}
                  >
                    <span>{item.label}</span>
                    {openNewTab ? (
                      <span className="text-[10px] opacity-65">↗</span>
                    ) : null}
                  </span>
                );
              }

              if (isExternalUrl || openNewTab) {
                return (
                  <a
                    key={`${item.label}-${item.href}-${idx}`}
                    href={item.href}
                    target={openNewTab ? "_blank" : "_self"}
                    rel={openNewTab ? "noopener noreferrer" : undefined}
                    style={customText ? { color: customText } : undefined}
                    className={cls}
                  >
                    <span>{item.label}</span>
                    {openNewTab ? (
                      <span className="text-[10px] opacity-65">↗</span>
                    ) : null}
                  </a>
                );
              }

              return (
                <Link
                  key={`${item.label}-${item.href}-${idx}`}
                  href={item.href}
                  style={customText ? { color: customText } : undefined}
                  className={cls}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        ) : null}

        <div className="flex items-center gap-2">
          {config.showThemeToggle ? (
            previewMode ? (
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] border border-outline-variant bg-surface-card text-on-surface">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
              </span>
            ) : (
              <ThemeToggle />
            )
          ) : null}

          {showGithubBtn ? (
            previewMode ? (
              <span
                style={customBtnStyle}
                className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-primary px-3.5 text-xs font-semibold text-on-primary sm:text-sm"
              >
                {githubIcon}
                {forceMobileLayout ? (
                  <span>GitHub</span>
                ) : (
                  <>
                    <span className="sm:hidden">GitHub</span>
                    <span className="hidden sm:inline">
                      {config.githubLabel}
                    </span>
                  </>
                )}
              </span>
            ) : (
              <a
                href={resolvedGithubUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={customBtnStyle}
                className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-primary px-3.5 text-xs font-semibold text-on-primary transition-opacity hover:opacity-90 sm:text-sm"
              >
                {githubIcon}
                <span className="sm:hidden">GitHub</span>
                <span className="hidden sm:inline">{config.githubLabel}</span>
              </a>
            )
          ) : null}

          {forceMobileLayout ? (
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] border border-outline-variant bg-surface-card text-on-surface">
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
            </span>
          ) : !previewMode ? (
            <MobileNavMenu links={visibleLinks} />
          ) : null}
        </div>
      </div>
    </header>
  );
}
