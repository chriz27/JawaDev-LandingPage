export type SocialChannelKey =
  | "social_instagram"
  | "social_youtube"
  | "social_x"
  | "social_reddit"
  | "social_github"
  | "social_tiktok"
  | "social_facebook"
  | "social_discord"
  | "social_telegram"
  | "social_whatsapp"
  | "social_gmail"
  | "social_linkedin";

export type SocialLinksMap = Record<SocialChannelKey, string>;

export type ContactDisplayMode = "card" | "logo_only" | "logo_username";

export interface ContactChannelCard {
  key: SocialChannelKey;
  label: string;
  href: string;
  subtitle: string;
  username: string;
}

export interface ContactSectionConfig {
  title: string;
  subtitle: string;
  displayMode: ContactDisplayMode;
  columnsDesktop: 3 | 4 | 5;
  showIcons: boolean;
  showSubtitle: boolean;
  socialLinks?: Partial<SocialLinksMap>;
}

export const SOCIAL_CHANNEL_FIELDS: Array<{
  key: SocialChannelKey;
  label: string;
  shortLabel: string;
  placeholder: string;
  subtitle: string;
  type?: "url" | "email";
}> = [
  {
    key: "social_instagram",
    label: "Instagram (IG)",
    shortLabel: "Instagram",
    placeholder: "https://instagram.com/jawadev",
    subtitle: "Kunjungi profil",
  },
  {
    key: "social_youtube",
    label: "YouTube (YT)",
    shortLabel: "YouTube",
    placeholder: "https://youtube.com/@jawadev",
    subtitle: "Buka kanal",
  },
  {
    key: "social_x",
    label: "X (Twitter)",
    shortLabel: "X (Twitter)",
    placeholder: "https://x.com/jawadev_id",
    subtitle: "Ikuti pembaruan",
  },
  {
    key: "social_reddit",
    label: "Reddit",
    shortLabel: "Reddit",
    placeholder: "https://reddit.com/u/jawadev",
    subtitle: "Diskusi komunitas",
  },
  {
    key: "social_github",
    label: "GitHub",
    shortLabel: "GitHub",
    placeholder: "https://github.com/jawadev",
    subtitle: "Lihat repositori",
  },
  {
    key: "social_tiktok",
    label: "TikTok (TK)",
    shortLabel: "TikTok",
    placeholder: "https://tiktok.com/@jawadev.id",
    subtitle: "Tonton konten",
  },
  {
    key: "social_facebook",
    label: "Facebook (FB)",
    shortLabel: "Facebook",
    placeholder: "https://facebook.com/jawadev.id",
    subtitle: "Kunjungi halaman",
  },
  {
    key: "social_discord",
    label: "Discord",
    shortLabel: "Discord",
    placeholder: "https://discord.gg/jawadev",
    subtitle: "Gabung komunitas",
  },
  {
    key: "social_telegram",
    label: "Telegram",
    shortLabel: "Telegram",
    placeholder: "https://t.me/jawadev_id",
    subtitle: "Kirim pesan",
  },
  {
    key: "social_whatsapp",
    label: "WhatsApp (WA)",
    shortLabel: "WhatsApp",
    placeholder: "https://wa.me/6281234567890",
    subtitle: "Hubungi langsung",
  },
  {
    key: "social_gmail",
    label: "Gmail / Email",
    shortLabel: "Email",
    placeholder: "halo@jawadev.id",
    subtitle: "Kirim email",
    type: "email",
  },
  {
    key: "social_linkedin",
    label: "LinkedIn & Lainnya",
    shortLabel: "LinkedIn",
    placeholder: "https://linkedin.com/company/jawadev",
    subtitle: "Profil profesional",
  },
];

export const EMPTY_SOCIAL_LINKS: SocialLinksMap = {
  social_instagram: "",
  social_youtube: "",
  social_x: "",
  social_reddit: "",
  social_github: "",
  social_tiktok: "",
  social_facebook: "",
  social_discord: "",
  social_telegram: "",
  social_whatsapp: "",
  social_gmail: "",
  social_linkedin: "",
};

export const DEFAULT_CONTACT_TITLE = "Kontak & Sosial Media";
export const DEFAULT_CONTACT_SUBTITLE =
  "Punya pertanyaan seputar kode, ingin kolaborasi, atau sekadar menyapa tim kami? Hubungi kami melalui kanal resmi berikut.";

export function mergeSocialLinks(
  settingsMap: Record<string, string>,
  sectionSocialLinks?: unknown
): SocialLinksMap {
  const fromSection =
    sectionSocialLinks &&
    typeof sectionSocialLinks === "object" &&
    !Array.isArray(sectionSocialLinks)
      ? (sectionSocialLinks as Record<string, unknown>)
      : null;

  const result: SocialLinksMap = { ...EMPTY_SOCIAL_LINKS };
  for (const field of SOCIAL_CHANNEL_FIELDS) {
    if (fromSection && typeof fromSection[field.key] === "string") {
      result[field.key] = (fromSection[field.key] as string).trim();
    } else if (field.key === "social_gmail") {
      result[field.key] = (
        settingsMap.social_gmail ||
        settingsMap.contact_email ||
        ""
      ).trim();
    } else {
      result[field.key] = (settingsMap[field.key] || "").trim();
    }
  }
  return result;
}

export function extractChannelUsername(
  key: SocialChannelKey,
  rawValue: string
): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return "";

  if (key === "social_gmail") {
    return trimmed.replace(/^mailto:/i, "");
  }

  try {
    const url = new URL(
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? trimmed
        : `https://${trimmed}`
    );
    const segments = url.pathname
      .split("/")
      .map((s) => s.trim())
      .filter(Boolean);

    if (key === "social_whatsapp") {
      const digits = segments[0]?.replace(/[^0-9+]/g, "");
      if (digits) return digits.startsWith("+") ? digits : `+${digits}`;
    }

    if (key === "social_reddit" && segments.length >= 2) {
      return `${segments[0]}/${segments[1]}`;
    }

    if (key === "social_linkedin" && segments.length >= 2) {
      return `${segments[0]}/${segments[1]}`;
    }

    if (key === "social_discord" && segments.length >= 1) {
      return `discord.gg/${segments[segments.length - 1]}`;
    }

    const handle = segments[segments.length - 1];
    if (handle) {
      return handle.startsWith("@") ? handle : `@${handle}`;
    }
    return url.hostname.replace(/^www\./, "");
  } catch {
    return trimmed;
  }
}

export function buildContactCardsFromMap(
  links: Partial<Record<SocialChannelKey, string>>
): ContactChannelCard[] {
  const cards: ContactChannelCard[] = [];
  for (const field of SOCIAL_CHANNEL_FIELDS) {
    const raw = (links[field.key] || "").trim();
    if (!raw) continue;
    const href =
      field.key === "social_gmail"
        ? raw.startsWith("mailto:")
          ? raw
          : `mailto:${raw}`
        : raw;
    const username = extractChannelUsername(field.key, raw);
    cards.push({
      key: field.key,
      label: field.shortLabel,
      href,
      subtitle: field.key === "social_gmail" ? username : field.subtitle,
      username,
    });
  }
  return cards;
}

export function buildContactCardsFromSettings(
  settings: Record<string, string>,
  sectionSocialLinks?: unknown
): ContactChannelCard[] {
  return buildContactCardsFromMap(
    mergeSocialLinks(settings, sectionSocialLinks)
  );
}

const VALID_DISPLAY_MODES = new Set<string>([
  "card",
  "logo_only",
  "logo_username",
]);

export function parseContactSectionConfig(
  contentJson: Record<string, unknown>
): ContactSectionConfig {
  const rawCols = Number(contentJson.columnsDesktop);
  const columnsDesktop: 3 | 4 | 5 =
    rawCols === 3 ? 3 : rawCols === 4 ? 4 : 5;
  const displayMode = (
    typeof contentJson.displayMode === "string" &&
    VALID_DISPLAY_MODES.has(contentJson.displayMode)
      ? contentJson.displayMode
      : "card"
  ) as ContactDisplayMode;

  const socialLinks =
    contentJson.socialLinks &&
    typeof contentJson.socialLinks === "object" &&
    !Array.isArray(contentJson.socialLinks)
      ? (contentJson.socialLinks as Partial<SocialLinksMap>)
      : undefined;

  return {
    title:
      typeof contentJson.title === "string" && contentJson.title.trim()
        ? contentJson.title.trim()
        : DEFAULT_CONTACT_TITLE,
    subtitle:
      typeof contentJson.subtitle === "string"
        ? contentJson.subtitle.trim()
        : DEFAULT_CONTACT_SUBTITLE,
    displayMode,
    columnsDesktop,
    showIcons: contentJson.showIcons !== false,
    showSubtitle: contentJson.showSubtitle !== false,
    socialLinks,
  };
}

export function SocialBrandLogo({
  fieldKey,
  className = "h-4 w-4",
}: {
  fieldKey: SocialChannelKey;
  className?: string;
}) {
  switch (fieldKey) {
    case "social_instagram":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "social_youtube":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
        </svg>
      );
    case "social_x":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
        </svg>
      );
    case "social_reddit":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M24 11.5c0-1.65-1.35-3-3-3-.96 0-1.86.48-2.42 1.24-1.64-1-3.75-1.64-6.07-1.72.08-1.1.4-3.05 1.52-3.7.72-.4 1.73-.24 3 .5C17.2 6.3 18.46 7.5 20 7.5c1.65 0 3-1.35 3-3s-1.35-3-3-3c-1.38 0-2.54.94-2.88 2.22-1.43-.72-2.64-.8-3.6-.25-1.64.94-1.95 3.47-2 4.55-2.33.08-4.45.7-6.1 1.72C4.86 8.98 3.96 8.5 3 8.5c-1.65 0-3 1.35-3 3 0 1.32.84 2.44 2.05 2.84-.03.22-.05.44-.05.66 0 3.86 4.5 7 10 7s10-3.14 10-7c0-.22-.02-.44-.05-.66 1.2-.4 2.05-1.54 2.05-2.84ZM8.5 14a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm7.28 3.9c-1.08.8-2.55 1.1-3.78 1.1s-2.7-.3-3.78-1.1a.6.6 0 0 1 .72-.96c.82.6 2 .86 3.06.86s2.24-.26 3.06-.86a.6.6 0 1 1 .72.96Zm-.28-3.9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
        </svg>
      );
    case "social_github":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.26 5.67.42.36.79 1.06.79 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
        </svg>
      );
    case "social_tiktok":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298 0 .593.046.877.136V9.4a6.33 6.33 0 0 0-.877-.062A6.34 6.34 0 0 0 3.13 15.68a6.34 6.34 0 0 0 10.86 4.43 6.28 6.28 0 0 0 1.83-4.44V8.81a8.26 8.26 0 0 0 4.84 1.55V6.91a4.8 4.8 0 0 1-1.07-.22Z" />
        </svg>
      );
    case "social_facebook":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.09 0 2.23.2 2.23.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12Z" />
        </svg>
      );
    case "social_discord":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M20.32 4.37a19.8 19.8 0 0 0-4.89-1.52.07.07 0 0 0-.08.04c-.21.38-.45.87-.61 1.25a18.3 18.3 0 0 0-5.48 0c-.16-.39-.41-.87-.62-1.25a.08.08 0 0 0-.08-.04 19.7 19.7 0 0 0-4.89 1.52.07.07 0 0 0-.03.03C.53 9.04-.32 13.58.1 18.06a.08.08 0 0 0 .03.05 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.22-2a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13c.13-.09.25-.19.37-.29a.08.08 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.08.08 0 0 1 .08.01c.12.1.25.2.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.89a.08.08 0 0 0-.04.11c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.8 19.8 0 0 0 6-3.03.08.08 0 0 0 .03-.05c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z" />
        </svg>
      );
    case "social_telegram":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M21.94 2.66a1.15 1.15 0 0 0-1.2-.19L2.5 10.1a1.1 1.1 0 0 0 .08 2.05l4.47 1.49 1.72 5.42a1 1 0 0 0 1.69.37l2.53-2.54 4.53 3.33a1.2 1.2 0 0 0 1.88-.72l2.92-15.65a1.15 1.15 0 0 0-.38-1.19ZM9.53 14.37l-.38 3.24-1.26-3.98 9.6-6.25-7.96 6.99Z" />
        </svg>
      );
    case "social_whatsapp":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12.04 2a9.94 9.94 0 0 0-8.6 14.92L2 22l5.25-1.38A9.94 9.94 0 1 0 12.04 2Zm5.8 14.08c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.12.11-1.8-.11-.42-.13-.95-.31-1.63-.6-2.88-1.24-4.76-4.14-4.9-4.33-.14-.2-1.17-1.56-1.17-2.98s.74-2.11 1-2.4c.27-.29.58-.36.78-.36h.56c.18 0 .42-.07.66.5.24.58.83 2.02.9 2.16.07.15.12.32.02.51-.1.2-.14.32-.29.49-.14.17-.3.38-.43.51-.15.14-.3.3-.13.59.17.29.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.35 1.46.29.14.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.66-.14.27.1 1.71.81 2 .95.3.15.49.22.56.34.07.12.07.7-.17 1.38Z" />
        </svg>
      );
    case "social_gmail":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
          <path d="m3.5 6.5 8.5 6 8.5-6" />
        </svg>
      );
    case "social_linkedin":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14Zm-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75ZM6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68Zm1.39 9.94v-8.37H5.5v8.37h2.77Z" />
        </svg>
      );
  }
}

interface ContactSectionViewProps {
  config: ContactSectionConfig;
  cards: ContactChannelCard[];
  previewMode?: boolean;
  forceMobileLayout?: boolean;
}

export function ContactSectionView({
  config,
  cards,
  previewMode = false,
  forceMobileLayout = false,
}: ContactSectionViewProps) {
  if (cards.length === 0 && !previewMode) {
    return null;
  }

  const gridClass = forceMobileLayout
    ? "grid grid-cols-1 gap-3"
    : config.columnsDesktop === 3
      ? "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
      : config.columnsDesktop === 4
        ? "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        : "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5";

  return (
    <section
      id={previewMode ? undefined : "kontak"}
      className={previewMode ? "space-y-6" : "scroll-mt-24 py-14"}
    >
      <div
        className={
          previewMode
            ? "space-y-6"
            : "mx-auto max-w-7xl space-y-6 px-4 sm:px-6"
        }
      >
        <div className="space-y-1">
          <h2
            className={
              forceMobileLayout
                ? "font-heading text-2xl font-bold text-primary"
                : "font-heading text-2xl font-bold text-primary sm:text-3xl"
            }
          >
            {config.title}
          </h2>
          {config.subtitle ? (
            <p className="text-sm text-on-surface-variant">{config.subtitle}</p>
          ) : null}
        </div>

        {cards.length === 0 ? (
          <div className="rounded-[14px] border border-dashed border-outline-variant bg-surface-low/60 p-6 text-center text-xs text-on-surface-variant">
            Belum ada tautan sosial media/kontak yang diisi. Isi salah satu
            tautan kanal di bawah — bagian ini otomatis tersembunyi di Landing
            Page publik jika semua tautan kosong.
          </div>
        ) : config.displayMode === "logo_only" ? (
          /* Model 2: Hanya Logo Saja */
          <div className="flex flex-wrap items-center gap-3">
            {cards.map((item) => {
              const cls =
                "inline-flex h-12 w-12 items-center justify-center rounded-[14px] border border-outline-variant bg-surface-card text-primary transition-all hover:-translate-y-0.5 hover:border-secondary hover:text-secondary";
              if (previewMode) {
                return (
                  <span
                    key={item.key}
                    title={`${item.label} (${item.username})`}
                    className={cls}
                  >
                    <SocialBrandLogo fieldKey={item.key} className="h-5 w-5" />
                  </span>
                );
              }
              return (
                <a
                  key={item.key}
                  href={item.href}
                  title={`${item.label} (${item.username})`}
                  aria-label={item.label}
                  target={item.href.startsWith("mailto:") ? undefined : "_blank"}
                  rel={
                    item.href.startsWith("mailto:")
                      ? undefined
                      : "noopener noreferrer"
                  }
                  className={cls}
                >
                  <SocialBrandLogo fieldKey={item.key} className="h-5 w-5" />
                </a>
              );
            })}
          </div>
        ) : config.displayMode === "logo_username" ? (
          /* Model 3: Logo dan Nama Username */
          <div className="flex flex-wrap items-center gap-3">
            {cards.map((item) => {
              const cls =
                "inline-flex items-center gap-2.5 rounded-[12px] border border-outline-variant bg-surface-card px-4 py-2.5 text-sm transition-colors hover:border-secondary";
              const inner = (
                <>
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border border-outline-variant/70 bg-surface-low text-secondary">
                    <SocialBrandLogo fieldKey={item.key} className="h-4 w-4" />
                  </span>
                  <span className="font-code text-xs font-semibold text-primary">
                    {item.username}
                  </span>
                </>
              );

              if (previewMode) {
                return (
                  <span key={item.key} title={item.label} className={cls}>
                    {inner}
                  </span>
                );
              }
              return (
                <a
                  key={item.key}
                  href={item.href}
                  title={item.label}
                  target={item.href.startsWith("mailto:") ? undefined : "_blank"}
                  rel={
                    item.href.startsWith("mailto:")
                      ? undefined
                      : "noopener noreferrer"
                  }
                  className={cls}
                >
                  {inner}
                </a>
              );
            })}
          </div>
        ) : (
          /* Model 1: Kartu Lengkap (Saat Ini) */
          <div className={gridClass}>
            {cards.map((item) => {
              const cardContent = (
                <>
                  <div className="flex items-center gap-2">
                    {config.showIcons ? (
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border border-outline-variant/70 bg-surface-low text-secondary">
                        <SocialBrandLogo
                          fieldKey={item.key}
                          className="h-4 w-4"
                        />
                      </span>
                    ) : null}
                    <span className="font-heading text-sm font-bold text-primary">
                      {item.label}
                    </span>
                  </div>
                  {config.showSubtitle ? (
                    <span className="mt-1 truncate text-xs text-secondary">
                      {item.subtitle}
                    </span>
                  ) : null}
                </>
              );

              const cardClass =
                "flex flex-col rounded-[14px] border border-outline-variant bg-surface-card p-4 transition-colors hover:border-secondary";

              if (previewMode) {
                return (
                  <div key={item.key} className={cardClass}>
                    {cardContent}
                  </div>
                );
              }

              return (
                <a
                  key={item.key}
                  href={item.href}
                  target={item.href.startsWith("mailto:") ? undefined : "_blank"}
                  rel={
                    item.href.startsWith("mailto:")
                      ? undefined
                      : "noopener noreferrer"
                  }
                  className={cardClass}
                >
                  {cardContent}
                </a>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
