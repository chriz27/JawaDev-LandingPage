import { TechCarousel } from "@/components/public/TechCarousel";
import {
  DEFAULT_TECH_ITEMS,
  TECH_ICON_OPTIONS,
  normalizeHexColor,
  type TechCardData,
  type TechIconKey,
} from "@/components/public/tech-icons";

export interface TechSectionConfig {
  title: string;
  subtitle: string;
  autoPlay: boolean;
  autoPlaySeconds: number;
  items: TechCardData[];
}

export const DEFAULT_TECH_TITLE = "Teknologi, Framework & AI";
export const DEFAULT_TECH_SUBTITLE =
  "Tumpukan teknologi modern dan asisten AI yang kami pakai sehari-hari agar setiap WebApp tetap ringan, mudah dipelajari pemula, dan siap di-deploy gratis.";

const VALID_ICON_KEYS = new Set<string>(TECH_ICON_OPTIONS.map((o) => o.key));

export function parseTechSectionConfig(
  contentJson: Record<string, unknown>
): TechSectionConfig {
  const rawSeconds = Number(contentJson.autoPlaySeconds);
  const autoPlaySeconds =
    Number.isFinite(rawSeconds) && rawSeconds >= 2 && rawSeconds <= 15
      ? rawSeconds
      : 5;

  const rawItems = Array.isArray(contentJson.items)
    ? (contentJson.items as Array<Record<string, unknown>>)
        .map((item) => {
          const name = typeof item?.name === "string" ? item.name.trim() : "";
          const desc = typeof item?.desc === "string" ? item.desc.trim() : "";
          const rawIcon =
            typeof item?.iconKey === "string" ? item.iconKey.trim() : "code";
          const iconKey = (
            VALID_ICON_KEYS.has(rawIcon) ? rawIcon : "code"
          ) as TechIconKey;
          const iconUrl =
            typeof item?.iconUrl === "string" && item.iconUrl.trim()
              ? item.iconUrl.trim()
              : undefined;
          const iconColor =
            typeof item?.iconColor === "string"
              ? normalizeHexColor(item.iconColor)
              : undefined;
          return {
            name,
            desc,
            iconKey,
            ...(iconUrl ? { iconUrl } : {}),
            ...(iconColor ? { iconColor } : {}),
          };
        })
        .filter((item) => item.name)
    : [];

  return {
    title:
      typeof contentJson.title === "string" && contentJson.title.trim()
        ? contentJson.title.trim()
        : DEFAULT_TECH_TITLE,
    subtitle:
      typeof contentJson.subtitle === "string"
        ? contentJson.subtitle.trim()
        : DEFAULT_TECH_SUBTITLE,
    autoPlay: contentJson.autoPlay !== false,
    autoPlaySeconds,
    items: rawItems.length > 0 ? rawItems : DEFAULT_TECH_ITEMS,
  };
}

interface TechSectionViewProps {
  config: TechSectionConfig;
  previewMode?: boolean;
  forceMobileLayout?: boolean;
}

export function TechSectionView({
  config,
  previewMode = false,
  forceMobileLayout = false,
}: TechSectionViewProps) {
  return (
    <section
      id={previewMode ? undefined : "teknologi"}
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

      <TechCarousel
        items={config.items}
        autoPlay={config.autoPlay}
        autoPlaySeconds={config.autoPlaySeconds}
        forceMobileLayout={forceMobileLayout}
      />
    </section>
  );
}
