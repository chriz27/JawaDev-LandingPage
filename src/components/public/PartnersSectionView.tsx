import {
  DEFAULT_PARTNER_LOGOS,
  PartnerLogoMarquee,
  type PartnerLogoData,
} from "@/components/public/PartnerLogoMarquee";
import {
  TECH_ICON_OPTIONS,
  normalizeHexColor,
  type TechIconKey,
} from "@/components/public/tech-icons";
import { Button } from "@/components/ui/Button";

export interface PartnersSectionConfig {
  title: string;
  subtitle: string;
  marqueeRows: 1 | 2;
  showCtaButton: boolean;
  ctaLabel: string;
  ctaUrl: string;
  items: PartnerLogoData[];
}

export const DEFAULT_PARTNERS_TITLE = "Partnership & Kolaborasi";
export const DEFAULT_PARTNERS_SUBTITLE =
  "Ruang terbuka bagi komunitas, UMKM, maupun kreator teknologi yang ingin berkolaborasi mengembangkan WebApp bermanfaat.";

const VALID_ICON_KEYS = new Set<string>(TECH_ICON_OPTIONS.map((o) => o.key));

export function parsePartnersSectionConfig(
  contentJson: Record<string, unknown>
): PartnersSectionConfig {
  const marqueeRows = Number(contentJson.marqueeRows) === 1 ? 1 : 2;
  const rawItems = Array.isArray(contentJson.items)
    ? (contentJson.items as Array<Record<string, unknown>>)
        .map((item) => {
          const name = typeof item?.name === "string" ? item.name.trim() : "";
          const rawIcon =
            typeof item?.iconKey === "string" ? item.iconKey.trim() : "globe";
          const iconKey = (
            VALID_ICON_KEYS.has(rawIcon) ? rawIcon : "globe"
          ) as TechIconKey;
          const iconUrl =
            typeof item?.iconUrl === "string" && item.iconUrl.trim()
              ? item.iconUrl.trim()
              : undefined;
          const iconColor =
            typeof item?.iconColor === "string"
              ? normalizeHexColor(item.iconColor)
              : undefined;
          const url =
            typeof item?.url === "string" && item.url.trim()
              ? item.url.trim()
              : undefined;
          return {
            name,
            iconKey,
            ...(iconUrl ? { iconUrl } : {}),
            ...(iconColor ? { iconColor } : {}),
            ...(url ? { url } : {}),
          };
        })
        .filter((item) => item.name)
    : [];

  return {
    title:
      typeof contentJson.title === "string" && contentJson.title.trim()
        ? contentJson.title.trim()
        : DEFAULT_PARTNERS_TITLE,
    subtitle:
      typeof contentJson.subtitle === "string"
        ? contentJson.subtitle.trim()
        : DEFAULT_PARTNERS_SUBTITLE,
    marqueeRows,
    showCtaButton: contentJson.showCtaButton !== false,
    ctaLabel:
      typeof contentJson.ctaLabel === "string" && contentJson.ctaLabel.trim()
        ? contentJson.ctaLabel.trim()
        : "Ajukan Kolaborasi",
    ctaUrl:
      typeof contentJson.ctaUrl === "string" && contentJson.ctaUrl.trim()
        ? contentJson.ctaUrl.trim()
        : "/#kontak",
    items: rawItems.length > 0 ? rawItems : DEFAULT_PARTNER_LOGOS,
  };
}

interface PartnersSectionViewProps {
  config: PartnersSectionConfig;
  previewMode?: boolean;
  forceMobileLayout?: boolean;
}

export function PartnersSectionView({
  config,
  previewMode = false,
  forceMobileLayout = false,
}: PartnersSectionViewProps) {
  return (
    <section
      id={previewMode ? undefined : "kolaborasi"}
      className="scroll-mt-24 space-y-6"
    >
      <div className="mx-auto max-w-2xl space-y-2 text-center">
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

      <PartnerLogoMarquee
        items={config.items}
        rows={config.marqueeRows}
        previewMode={previewMode}
      />

      {config.showCtaButton ? (
        <div className="flex justify-center pt-1">
          {previewMode ? (
            <span className="inline-flex items-center justify-center rounded-[12px] border border-outline-variant bg-surface-card px-5 py-2.5 text-sm font-semibold text-on-surface">
              {config.ctaLabel}
            </span>
          ) : (
            <Button href={config.ctaUrl} variant="outline">
              {config.ctaLabel}
            </Button>
          )}
        </div>
      ) : null}
    </section>
  );
}
