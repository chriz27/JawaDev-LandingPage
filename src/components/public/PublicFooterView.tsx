import { normalizeHexColor } from "@/components/public/tech-icons";

export type FooterAlignment = "between" | "center";

export interface FooterSectionConfig {
  showBrandName: boolean;
  copyrightText: string;
  tagline: string;
  alignment: FooterAlignment;
  bgType: "default" | "color";
  bgColor: string;
  textColor: string;
}

export const DEFAULT_FOOTER_CONFIG: FooterSectionConfig = {
  showBrandName: true,
  copyrightText: "",
  tagline: "",
  alignment: "between",
  bgType: "default",
  bgColor: "#F1F5F9",
  textColor: "",
};

export function parseFooterSectionConfig(
  contentJson: Record<string, unknown>
): FooterSectionConfig {
  return {
    showBrandName: contentJson.showBrandName !== false,
    copyrightText:
      typeof contentJson.copyrightText === "string"
        ? contentJson.copyrightText.trim()
        : "",
    tagline:
      typeof contentJson.tagline === "string"
        ? contentJson.tagline.trim()
        : "",
    alignment: contentJson.alignment === "center" ? "center" : "between",
    bgType: contentJson.bgType === "color" ? "color" : "default",
    bgColor:
      normalizeHexColor(
        typeof contentJson.bgColor === "string"
          ? contentJson.bgColor
          : undefined
      ) ?? DEFAULT_FOOTER_CONFIG.bgColor,
    textColor:
      normalizeHexColor(
        typeof contentJson.textColor === "string"
          ? contentJson.textColor
          : undefined
      ) ?? "",
  };
}

interface PublicFooterViewProps {
  config: FooterSectionConfig;
  siteName: string;
  forceMobileLayout?: boolean;
}

export function PublicFooterView({
  config,
  siteName,
  forceMobileLayout = false,
}: PublicFooterViewProps) {
  const customBg = config.bgType === "color" ? config.bgColor : undefined;
  const customText = config.textColor || undefined;
  const isCentered = config.alignment === "center";

  const layoutClass = isCentered
    ? "mx-auto flex max-w-7xl flex-col items-center justify-center gap-1.5 px-4 py-6 text-center text-xs sm:px-6"
    : forceMobileLayout
      ? "mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-center text-xs"
      : "mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs sm:flex-row sm:px-6";

  const brandBlockClass = isCentered
    ? "flex flex-col items-center gap-0.5"
    : forceMobileLayout
      ? "flex flex-col items-center gap-0.5"
      : "flex flex-col items-center gap-0.5 sm:items-start";

  return (
    <footer
      style={{
        ...(customBg ? { backgroundColor: customBg } : {}),
        ...(customText ? { color: customText } : {}),
      }}
      className={`w-full border-t border-outline-variant/70 ${
        customBg ? "" : "bg-surface-low"
      } ${customText ? "" : "text-on-surface-variant"}`}
    >
      <div className={layoutClass}>
        {config.showBrandName || config.tagline ? (
          <div className={brandBlockClass}>
            {config.showBrandName ? (
              <span
                style={customText ? { color: customText } : undefined}
                className={`font-heading font-bold ${
                  customText ? "" : "text-primary"
                }`}
              >
                {siteName}
              </span>
            ) : null}
            {config.tagline ? (
              <span
                style={
                  customText ? { color: customText, opacity: 0.8 } : undefined
                }
                className={`text-[11px] ${
                  customText ? "" : "text-on-surface-variant"
                }`}
              >
                {config.tagline}
              </span>
            ) : null}
          </div>
        ) : null}

        <p
          style={customText ? { color: customText, opacity: 0.88 } : undefined}
          className="font-code"
        >
          {config.copyrightText || `© ${new Date().getFullYear()} ${siteName}`}
        </p>
      </div>
    </footer>
  );
}
