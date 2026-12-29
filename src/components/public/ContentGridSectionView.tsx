import Link from "next/link";
import { ContentGridCarousel } from "@/components/public/ContentGridOverflow";
import {
  TECH_ICON_OPTIONS,
  TechIconBadge,
  normalizeHexColor,
  type TechIconKey,
} from "@/components/public/tech-icons";

export type ContentGridOverflowMode = "grid" | "carousel" | "marquee" | "scroll";

export interface ContentGridCardItem {
  title: string;
  description: string;
  badge: string;
  badgeBgColor: string;
  badgeTextColor: string;
  showIcon: boolean;
  iconKey: TechIconKey;
  iconUrl?: string;
  iconColor: string;
  linkLabel: string;
  linkUrl: string;
}

export interface ContentGridConfig {
  title: string;
  subtitle: string;
  alignment: "left" | "center";
  columnsDesktop: 1 | 2 | 3 | 4;
  overflowBehavior: ContentGridOverflowMode;
  autoPlaySeconds: number;
  titleColor: string;
  subtitleColor: string;
  cardBgColor: string;
  cardBorderColor: string;
  cardTitleColor: string;
  cardDescColor: string;
  items: ContentGridCardItem[];
}

const VALID_ICON_KEYS = new Set<string>(TECH_ICON_OPTIONS.map((o) => o.key));

export const DEFAULT_CONTENT_GRID_ITEMS: ContentGridCardItem[] = [
  {
    title: "Next.js App Router",
    description: "Full-stack React dengan SSR cepat untuk SEO optimal.",
    badge: "Framework",
    badgeBgColor: "#DBEAFE",
    badgeTextColor: "#1D4ED8",
    showIcon: true,
    iconKey: "code",
    iconColor: "#2563EB",
    linkLabel: "",
    linkUrl: "",
  },
  {
    title: "Tailwind CSS",
    description: "Utilitas desain modern dengan dukungan mode terang & gelap.",
    badge: "Styling",
    badgeBgColor: "#D1FAE5",
    badgeTextColor: "#047857",
    showIcon: true,
    iconKey: "tailwind",
    iconColor: "#0D9488",
    linkLabel: "",
    linkUrl: "",
  },
  {
    title: "PostgreSQL + Prisma",
    description: "Database relasional terstruktur di Supabase atau Neon.",
    badge: "Database",
    badgeBgColor: "#EDE9FE",
    badgeTextColor: "#6D28D9",
    showIcon: true,
    iconKey: "database",
    iconColor: "#7C3AED",
    linkLabel: "",
    linkUrl: "",
  },
];

const VALID_OVERFLOW_MODES = new Set<string>([
  "grid",
  "carousel",
  "marquee",
  "scroll",
]);

export function parseContentGridConfig(
  contentJson: Record<string, unknown>,
  fallbackTitle = "Grid Konten"
): ContentGridConfig {
  const rawCols = Number(contentJson.columnsDesktop);
  const columnsDesktop: 1 | 2 | 3 | 4 =
    rawCols === 1 ? 1 : rawCols === 2 ? 2 : rawCols === 4 ? 4 : 3;
  const overflowBehavior = (
    typeof contentJson.overflowBehavior === "string" &&
    VALID_OVERFLOW_MODES.has(contentJson.overflowBehavior)
      ? contentJson.overflowBehavior
      : "grid"
  ) as ContentGridOverflowMode;
  const rawSec = Number(contentJson.autoPlaySeconds);
  const autoPlaySeconds =
    Number.isFinite(rawSec) && rawSec >= 0 && rawSec <= 15 ? rawSec : 5;

  const rawItems = Array.isArray(contentJson.items)
    ? (contentJson.items as Array<Record<string, unknown>>)
        .map((raw) => {
          const title = typeof raw?.title === "string" ? raw.title.trim() : "";
          const description =
            typeof raw?.description === "string" ? raw.description.trim() : "";
          const badge = typeof raw?.badge === "string" ? raw.badge.trim() : "";
          const rawIcon =
            typeof raw?.iconKey === "string" ? raw.iconKey.trim() : "code";
          const iconKey = (
            VALID_ICON_KEYS.has(rawIcon) ? rawIcon : "code"
          ) as TechIconKey;
          const iconUrl =
            typeof raw?.iconUrl === "string" && raw.iconUrl.trim()
              ? raw.iconUrl.trim()
              : undefined;
          return {
            title,
            description,
            badge,
            badgeBgColor:
              normalizeHexColor(
                typeof raw?.badgeBgColor === "string"
                  ? raw.badgeBgColor
                  : undefined
              ) ?? "",
            badgeTextColor:
              normalizeHexColor(
                typeof raw?.badgeTextColor === "string"
                  ? raw.badgeTextColor
                  : undefined
              ) ?? "",
            showIcon: raw?.showIcon === true,
            iconKey,
            ...(iconUrl ? { iconUrl } : {}),
            iconColor:
              normalizeHexColor(
                typeof raw?.iconColor === "string" ? raw.iconColor : undefined
              ) ?? "#2563EB",
            linkLabel:
              typeof raw?.linkLabel === "string" ? raw.linkLabel.trim() : "",
            linkUrl:
              typeof raw?.linkUrl === "string" ? raw.linkUrl.trim() : "",
          };
        })
        .filter((i) => i.title)
    : [];

  return {
    title:
      typeof contentJson.title === "string" && contentJson.title.trim()
        ? contentJson.title.trim()
        : fallbackTitle,
    subtitle:
      typeof contentJson.subtitle === "string"
        ? contentJson.subtitle.trim()
        : "",
    alignment: contentJson.alignment === "center" ? "center" : "left",
    columnsDesktop,
    overflowBehavior,
    autoPlaySeconds,
    titleColor:
      normalizeHexColor(
        typeof contentJson.titleColor === "string"
          ? contentJson.titleColor
          : undefined
      ) ?? "",
    subtitleColor:
      normalizeHexColor(
        typeof contentJson.subtitleColor === "string"
          ? contentJson.subtitleColor
          : undefined
      ) ?? "",
    cardBgColor:
      normalizeHexColor(
        typeof contentJson.cardBgColor === "string"
          ? contentJson.cardBgColor
          : undefined
      ) ?? "",
    cardBorderColor:
      normalizeHexColor(
        typeof contentJson.cardBorderColor === "string"
          ? contentJson.cardBorderColor
          : undefined
      ) ?? "",
    cardTitleColor:
      normalizeHexColor(
        typeof contentJson.cardTitleColor === "string"
          ? contentJson.cardTitleColor
          : undefined
      ) ?? "",
    cardDescColor:
      normalizeHexColor(
        typeof contentJson.cardDescColor === "string"
          ? contentJson.cardDescColor
          : undefined
      ) ?? "",
    items: rawItems.length > 0 ? rawItems : DEFAULT_CONTENT_GRID_ITEMS,
  };
}

interface ContentGridSectionViewProps {
  config: ContentGridConfig;
  previewMode?: boolean;
  forceMobileLayout?: boolean;
}

export function ContentGridSectionView({
  config,
  previewMode = false,
  forceMobileLayout = false,
}: ContentGridSectionViewProps) {
  const isCentered = config.alignment === "center";

  const gridClass = forceMobileLayout
    ? "grid grid-cols-1 gap-4"
    : config.columnsDesktop === 1
      ? "grid grid-cols-1 gap-5"
      : config.columnsDesktop === 2
        ? "grid grid-cols-1 gap-5 md:grid-cols-2"
        : config.columnsDesktop === 4
          ? "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
          : "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3";

  const hasOverflow =
    config.items.length > (forceMobileLayout ? 1 : config.columnsDesktop);

  function renderCard(item: ContentGridCardItem, idx: number, extraClass = "") {
    const isExternal =
      item.linkUrl.startsWith("http://") ||
      item.linkUrl.startsWith("https://");

    return (
      <div
        key={`${item.title}-${idx}`}
        style={{
          ...(config.cardBgColor
            ? { backgroundColor: config.cardBgColor }
            : {}),
          ...(config.cardBorderColor
            ? { borderColor: config.cardBorderColor }
            : {}),
        }}
        className={`flex flex-col justify-between gap-3 rounded-[16px] border p-5 shadow-2xs transition-colors ${
          config.cardBgColor ? "" : "bg-surface-card"
        } ${
          config.cardBorderColor
            ? ""
            : "border-outline-variant/80 hover:border-secondary/60"
        } ${extraClass}`}
      >
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {item.showIcon ? (
              <TechIconBadge
                iconKey={item.iconKey}
                iconUrl={item.iconUrl}
                iconColor={item.iconColor}
                size="sm"
              />
            ) : null}
            {item.badge ? (
              <span
                style={{
                  ...(item.badgeBgColor
                    ? { backgroundColor: item.badgeBgColor }
                    : {}),
                  ...(item.badgeTextColor
                    ? { color: item.badgeTextColor }
                    : {}),
                }}
                className={`inline-block rounded-full px-2.5 py-0.5 font-code text-[11px] font-semibold ${
                  item.badgeBgColor ? "" : "bg-primary-container"
                } ${item.badgeTextColor ? "" : "text-on-primary-container"}`}
              >
                {item.badge}
              </span>
            ) : null}
          </div>

          <h3
            style={
              config.cardTitleColor
                ? { color: config.cardTitleColor }
                : undefined
            }
            className={`font-heading text-lg font-bold ${
              config.cardTitleColor ? "" : "text-primary"
            }`}
          >
            {item.title}
          </h3>

          {item.description ? (
            <p
              style={
                config.cardDescColor
                  ? { color: config.cardDescColor }
                  : undefined
              }
              className={`text-sm leading-relaxed ${
                config.cardDescColor ? "" : "text-on-surface-variant"
              }`}
            >
              {item.description}
            </p>
          ) : null}
        </div>

        {item.linkLabel && item.linkUrl ? (
          <div className="pt-1">
            {previewMode ? (
              <span className="text-xs font-semibold text-secondary">
                {item.linkLabel} →
              </span>
            ) : isExternal ? (
              <a
                href={item.linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-secondary hover:underline"
              >
                {item.linkLabel} →
              </a>
            ) : (
              <Link
                href={item.linkUrl}
                className="text-xs font-semibold text-secondary hover:underline"
              >
                {item.linkLabel} →
              </Link>
            )}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div
        className={`space-y-1.5 ${
          isCentered ? "mx-auto max-w-2xl text-center" : ""
        }`}
      >
        <h2
          style={config.titleColor ? { color: config.titleColor } : undefined}
          className={`font-heading font-bold ${
            forceMobileLayout ? "text-2xl" : "text-2xl sm:text-3xl"
          } ${config.titleColor ? "" : "text-primary"}`}
        >
          {config.title}
        </h2>
        {config.subtitle ? (
          <p
            style={
              config.subtitleColor
                ? { color: config.subtitleColor }
                : undefined
            }
            className={`text-sm ${
              config.subtitleColor ? "" : "text-on-surface-variant"
            }`}
          >
            {config.subtitle}
          </p>
        ) : null}
      </div>

      {hasOverflow && config.overflowBehavior === "carousel" ? (
        <ContentGridCarousel
          cards={config.items.map((item, idx) => renderCard(item, idx))}
          cardsPerRow={config.columnsDesktop}
          autoPlaySeconds={config.autoPlaySeconds}
          forceMobileLayout={forceMobileLayout}
        />
      ) : hasOverflow && config.overflowBehavior === "marquee" ? (
        <div className="group relative overflow-hidden py-1">
          <div className="flex shrink-0 items-stretch gap-4 pr-4 animate-marquee-left group-hover:[animation-play-state:paused]">
            {[...config.items, ...config.items].map((item, idx) =>
              renderCard(
                item,
                idx,
                forceMobileLayout
                  ? "w-[280px] shrink-0"
                  : config.columnsDesktop === 2
                    ? "w-[360px] shrink-0"
                    : config.columnsDesktop === 4
                      ? "w-[260px] shrink-0"
                      : "w-[310px] shrink-0"
              )
            )}
          </div>
        </div>
      ) : hasOverflow && config.overflowBehavior === "scroll" ? (
        <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
          {config.items.map((item, idx) =>
            renderCard(
              item,
              idx,
              forceMobileLayout
                ? "w-[85%] shrink-0 snap-start"
                : config.columnsDesktop === 2
                  ? "w-[46%] shrink-0 snap-start"
                  : config.columnsDesktop === 4
                    ? "w-[23.5%] min-w-[240px] shrink-0 snap-start"
                    : "w-[31.5%] min-w-[270px] shrink-0 snap-start"
            )
          )}
        </div>
      ) : (
        <div className={gridClass}>
          {config.items.map((item, idx) => renderCard(item, idx))}
        </div>
      )}
    </section>
  );
}
