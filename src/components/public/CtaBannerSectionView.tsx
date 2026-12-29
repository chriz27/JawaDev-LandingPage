import Link from "next/link";
import { normalizeHexColor } from "@/components/public/tech-icons";

export type BannerFontFamily = "heading" | "sans" | "code";
export type BannerTitleSize = "sm" | "md" | "lg" | "xl";
export type BannerSubtitleSize = "xs" | "sm" | "md" | "lg";

export interface CtaBannerConfig {
  title: string;
  subtitle: string;
  backgroundType: "color" | "image";
  backgroundColor: string;
  backgroundImageUrl: string;
  overlayOpacity: number;
  titleColor: string;
  titleFont: BannerFontFamily;
  titleSize: BannerTitleSize;
  subtitleColor: string;
  subtitleFont: BannerFontFamily;
  subtitleSize: BannerSubtitleSize;
  showButton: boolean;
  buttonLabel: string;
  buttonUrl: string;
  buttonBgColor: string;
  buttonTextColor: string;
}

export const DEFAULT_CTA_BANNER_CONFIG: CtaBannerConfig = {
  title: "Dibangun Terbuka untuk Dipelajari & Siap Deploy Gratis",
  subtitle:
    "Setiap proyek ditulis rapi agar mudah dipelajari pemula, di-fork, dan langsung dijalankan gratis di Vercel.",
  backgroundType: "color",
  backgroundColor: "#0F254A",
  backgroundImageUrl: "",
  overlayOpacity: 55,
  titleColor: "#FFFFFF",
  titleFont: "heading",
  titleSize: "lg",
  subtitleColor: "#DBEAFE",
  subtitleFont: "sans",
  subtitleSize: "sm",
  showButton: true,
  buttonLabel: "Pilih Proyek Pertama",
  buttonUrl: "/proyek",
  buttonBgColor: "#FFFFFF",
  buttonTextColor: "#0F254A",
};

const VALID_FONTS = new Set<string>(["heading", "sans", "code"]);
const VALID_TITLE_SIZES = new Set<string>(["sm", "md", "lg", "xl"]);
const VALID_SUBTITLE_SIZES = new Set<string>(["xs", "sm", "md", "lg"]);

export function parseCtaBannerConfig(
  contentJson: Record<string, unknown>
): CtaBannerConfig {
  const rawOverlay = Number(contentJson.overlayOpacity);
  const overlayOpacity =
    Number.isFinite(rawOverlay) && rawOverlay >= 0 && rawOverlay <= 85
      ? Math.round(rawOverlay)
      : DEFAULT_CTA_BANNER_CONFIG.overlayOpacity;

  const bgImage =
    typeof contentJson.backgroundImageUrl === "string"
      ? contentJson.backgroundImageUrl.trim()
      : "";
  const bgType =
    contentJson.backgroundType === "image" && bgImage ? "image" : "color";

  const subtitleRaw =
    typeof contentJson.subtitle === "string"
      ? contentJson.subtitle.trim()
      : typeof contentJson.description === "string"
        ? contentJson.description.trim()
        : DEFAULT_CTA_BANNER_CONFIG.subtitle;

  return {
    title:
      typeof contentJson.title === "string" && contentJson.title.trim()
        ? contentJson.title.trim()
        : DEFAULT_CTA_BANNER_CONFIG.title,
    subtitle: subtitleRaw,
    backgroundType:
      contentJson.backgroundType === "image" ? "image" : bgType,
    backgroundColor:
      normalizeHexColor(
        typeof contentJson.backgroundColor === "string"
          ? contentJson.backgroundColor
          : undefined
      ) ?? DEFAULT_CTA_BANNER_CONFIG.backgroundColor,
    backgroundImageUrl: bgImage,
    overlayOpacity,
    titleColor:
      normalizeHexColor(
        typeof contentJson.titleColor === "string"
          ? contentJson.titleColor
          : undefined
      ) ?? DEFAULT_CTA_BANNER_CONFIG.titleColor,
    titleFont: (
      typeof contentJson.titleFont === "string" &&
      VALID_FONTS.has(contentJson.titleFont)
        ? contentJson.titleFont
        : DEFAULT_CTA_BANNER_CONFIG.titleFont
    ) as BannerFontFamily,
    titleSize: (
      typeof contentJson.titleSize === "string" &&
      VALID_TITLE_SIZES.has(contentJson.titleSize)
        ? contentJson.titleSize
        : DEFAULT_CTA_BANNER_CONFIG.titleSize
    ) as BannerTitleSize,
    subtitleColor:
      normalizeHexColor(
        typeof contentJson.subtitleColor === "string"
          ? contentJson.subtitleColor
          : undefined
      ) ?? DEFAULT_CTA_BANNER_CONFIG.subtitleColor,
    subtitleFont: (
      typeof contentJson.subtitleFont === "string" &&
      VALID_FONTS.has(contentJson.subtitleFont)
        ? contentJson.subtitleFont
        : DEFAULT_CTA_BANNER_CONFIG.subtitleFont
    ) as BannerFontFamily,
    subtitleSize: (
      typeof contentJson.subtitleSize === "string" &&
      VALID_SUBTITLE_SIZES.has(contentJson.subtitleSize)
        ? contentJson.subtitleSize
        : DEFAULT_CTA_BANNER_CONFIG.subtitleSize
    ) as BannerSubtitleSize,
    showButton: contentJson.showButton !== false,
    buttonLabel:
      typeof contentJson.buttonLabel === "string" &&
      contentJson.buttonLabel.trim()
        ? contentJson.buttonLabel.trim()
        : DEFAULT_CTA_BANNER_CONFIG.buttonLabel,
    buttonUrl:
      typeof contentJson.buttonUrl === "string" && contentJson.buttonUrl.trim()
        ? contentJson.buttonUrl.trim()
        : DEFAULT_CTA_BANNER_CONFIG.buttonUrl,
    buttonBgColor:
      normalizeHexColor(
        typeof contentJson.buttonBgColor === "string"
          ? contentJson.buttonBgColor
          : undefined
      ) ?? DEFAULT_CTA_BANNER_CONFIG.buttonBgColor,
    buttonTextColor:
      normalizeHexColor(
        typeof contentJson.buttonTextColor === "string"
          ? contentJson.buttonTextColor
          : undefined
      ) ?? DEFAULT_CTA_BANNER_CONFIG.buttonTextColor,
  };
}

function fontClass(font: BannerFontFamily): string {
  if (font === "code") return "font-code";
  if (font === "sans") return "font-sans";
  return "font-heading";
}

function titleSizeClass(size: BannerTitleSize, mobile: boolean): string {
  switch (size) {
    case "sm":
      return mobile ? "text-lg" : "text-lg sm:text-xl";
    case "md":
      return mobile ? "text-xl" : "text-xl sm:text-2xl";
    case "xl":
      return mobile ? "text-3xl" : "text-3xl sm:text-4xl";
    case "lg":
    default:
      return mobile ? "text-2xl" : "text-2xl sm:text-3xl";
  }
}

function subtitleSizeClass(size: BannerSubtitleSize): string {
  switch (size) {
    case "xs":
      return "text-xs";
    case "md":
      return "text-base";
    case "lg":
      return "text-lg";
    case "sm":
    default:
      return "text-sm";
  }
}

interface CtaBannerSectionViewProps {
  config: CtaBannerConfig;
  isFirst?: boolean;
  previewMode?: boolean;
  forceMobileLayout?: boolean;
}

export function CtaBannerSectionView({
  config,
  isFirst = false,
  previewMode = false,
  forceMobileLayout = false,
}: CtaBannerSectionViewProps) {
  const useImage =
    config.backgroundType === "image" && Boolean(config.backgroundImageUrl);
  const isExternal =
    config.buttonUrl.startsWith("http://") ||
    config.buttonUrl.startsWith("https://");

  const buttonStyle = {
    backgroundColor: config.buttonBgColor,
    color: config.buttonTextColor,
  };

  return (
    <section
      style={{
        backgroundColor: config.backgroundColor,
        ...(useImage
          ? {
              backgroundImage: `url("${config.backgroundImageUrl.replace(/"/g, "")}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : {}),
      }}
      className={`relative w-full overflow-hidden ${
        previewMode ? "py-12 sm:py-14" : isFirst ? "py-12 sm:py-14" : "mt-14 py-12 sm:py-14"
      }`}
    >
      {useImage ? (
        <div
          aria-hidden="true"
          style={{
            backgroundColor: `rgba(8, 15, 30, ${config.overlayOpacity / 100})`,
          }}
          className="pointer-events-none absolute inset-0"
        />
      ) : null}

      <div
        className={`relative z-10 mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 ${
          forceMobileLayout ? "" : "md:flex-row md:items-center"
        }`}
      >
        <div className="max-w-2xl space-y-2">
          <h2
            style={{ color: config.titleColor }}
            className={`${fontClass(config.titleFont)} ${titleSizeClass(config.titleSize, forceMobileLayout)} font-bold leading-tight`}
          >
            {config.title}
          </h2>
          {config.subtitle ? (
            <p
              style={{ color: config.subtitleColor }}
              className={`${fontClass(config.subtitleFont)} ${subtitleSizeClass(config.subtitleSize)} leading-relaxed`}
            >
              {config.subtitle}
            </p>
          ) : null}
        </div>

        {config.showButton && config.buttonLabel ? (
          previewMode ? (
            <span
              style={buttonStyle}
              className="shrink-0 rounded-[12px] px-5 py-2.5 text-sm font-semibold shadow-xs"
            >
              {config.buttonLabel}
            </span>
          ) : isExternal ? (
            <a
              href={config.buttonUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={buttonStyle}
              className="shrink-0 rounded-[12px] px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
            >
              {config.buttonLabel}
            </a>
          ) : (
            <Link
              href={config.buttonUrl}
              style={buttonStyle}
              className="shrink-0 rounded-[12px] px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
            >
              {config.buttonLabel}
            </Link>
          )
        ) : null}
      </div>
    </section>
  );
}
