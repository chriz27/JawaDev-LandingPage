import {
  normalizeHexColor,
  renderTechIcon,
  resolveSimpleIconUrl,
  type TechIconKey,
} from "@/components/public/tech-icons";

export interface PartnerLogoData {
  name: string;
  iconKey: TechIconKey;
  iconUrl?: string;
  iconColor?: string;
  url?: string;
}

export const PARTNER_ACCENT_HEX = [
  "#7C3AED", // Violet
  "#0D9488", // Teal
  "#E11D48", // Rose
  "#059669", // Emerald
  "#4F46E5", // Indigo
  "#EC4899", // Pink
  "#10B981", // Emerald Light
  "#D97706", // Amber
  "#F43F5E", // Rose Light
  "#7C3AED", // Violet
  "#0D9488", // Teal
  "#2563EB", // Cobalt
] as const;

export function getPartnerEffectiveColor(
  item: { iconColor?: string },
  index: number
): string {
  return (
    normalizeHexColor(item.iconColor) ??
    PARTNER_ACCENT_HEX[index % PARTNER_ACCENT_HEX.length]
  );
}

export const DEFAULT_PARTNER_LOGOS: PartnerLogoData[] = [
  { name: "OpenSource ID", iconKey: "globe", iconColor: "#7C3AED" },
  { name: "UMKM Digital", iconKey: "layers", iconColor: "#0D9488" },
  { name: "Kampus Lab TI", iconKey: "code", iconColor: "#E11D48" },
  { name: "Nusantara Cloud", iconKey: "cloud", iconColor: "#059669" },
  { name: "DevLokal Hub", iconKey: "terminal", iconColor: "#4F46E5" },
  { name: "Media Tech", iconKey: "sparkle", iconColor: "#EC4899" },
  { name: "Startup Inkubator", iconKey: "cpu", iconColor: "#10B981" },
  { name: "Hackathon ID", iconKey: "shield", iconColor: "#D97706" },
  { name: "Kreator Edu", iconKey: "tailwind", iconColor: "#F43F5E" },
  { name: "Jawa Code Guild", iconKey: "database", iconColor: "#7C3AED" },
  { name: "Karya Web Studio", iconKey: "globe", iconColor: "#0D9488" },
  { name: "Sponsor Komunitas", iconKey: "sparkle", iconColor: "#2563EB" },
];

export function PartnerLogoIcon({
  item,
  index,
}: {
  item: PartnerLogoData;
  index: number;
}) {
  const trimmedUrl = item.iconUrl?.trim() || "";
  const validHex = normalizeHexColor(item.iconColor);
  const effectiveHex = getPartnerEffectiveColor(item, index);

  if (trimmedUrl) {
    const finalUrl = resolveSimpleIconUrl(trimmedUrl, validHex);
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={finalUrl}
        alt=""
        loading="lazy"
        className="h-6 w-6 shrink-0 rounded-[4px] object-contain"
      />
    );
  }

  return (
    <span
      style={{ color: effectiveHex }}
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center"
    >
      <span className="scale-[0.82]">{renderTechIcon(item.iconKey)}</span>
    </span>
  );
}

function MarqueeRow({
  items,
  direction,
  baseIndexOffset,
  previewMode,
}: {
  items: PartnerLogoData[];
  direction: "left" | "right";
  baseIndexOffset: number;
  previewMode?: boolean;
}) {
  const animClass =
    direction === "left" ? "animate-marquee-left" : "animate-marquee-right";

  const indexed = items.map((item, idx) => ({
    item,
    globalIndex: baseIndexOffset + idx,
  }));

  const baseList =
    indexed.length >= 4
      ? indexed
      : [...indexed, ...indexed, ...indexed, ...indexed].slice(
          0,
          Math.max(4, indexed.length * 2)
        );

  return (
    <div className="group relative flex overflow-hidden py-1.5">
      <div
        className={`flex shrink-0 items-center gap-4 pr-4 group-hover:[animation-play-state:paused] ${animClass}`}
      >
        {[...baseList, ...baseList].map(({ item, globalIndex }, idx) => {
          const pillClass =
            "flex h-16 min-w-[185px] shrink-0 items-center justify-center gap-2.5 rounded-[14px] border border-outline-variant/80 bg-surface-card px-5 shadow-xs transition-colors hover:border-secondary/60";
          const hasLink =
            !previewMode &&
            Boolean(
              item.url &&
                (item.url.startsWith("https://") ||
                  item.url.startsWith("http://") ||
                  item.url.startsWith("/"))
            );

          if (hasLink && item.url) {
            const isExternal =
              item.url.startsWith("https://") || item.url.startsWith("http://");
            return (
              <a
                key={`${item.name}-${idx}`}
                href={item.url}
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noopener noreferrer" : undefined}
                className={pillClass}
              >
                <PartnerLogoIcon item={item} index={globalIndex} />
                <span className="font-heading text-sm font-bold tracking-tight text-primary">
                  {item.name}
                </span>
              </a>
            );
          }

          return (
            <div key={`${item.name}-${idx}`} className={pillClass}>
              <PartnerLogoIcon item={item} index={globalIndex} />
              <span className="font-heading text-sm font-bold tracking-tight text-primary">
                {item.name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface PartnerLogoMarqueeProps {
  items?: PartnerLogoData[];
  rows?: 1 | 2;
  previewMode?: boolean;
}

export function PartnerLogoMarquee({
  items = DEFAULT_PARTNER_LOGOS,
  rows = 2,
  previewMode = false,
}: PartnerLogoMarqueeProps) {
  const safeItems = items.length > 0 ? items : DEFAULT_PARTNER_LOGOS;
  const useTwoRows = rows === 2 && safeItems.length >= 2;
  const midpoint = Math.ceil(safeItems.length / 2);
  const rowOne = useTwoRows ? safeItems.slice(0, midpoint) : safeItems;
  const rowTwo = useTwoRows ? safeItems.slice(midpoint) : [];

  return (
    <div className="relative overflow-hidden rounded-[20px] py-2">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-background to-transparent sm:w-20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-background to-transparent sm:w-20"
      />

      <div className="space-y-3">
        <MarqueeRow
          items={rowOne}
          direction="left"
          baseIndexOffset={0}
          previewMode={previewMode}
        />
        {rowTwo.length > 0 ? (
          <MarqueeRow
            items={rowTwo}
            direction="right"
            baseIndexOffset={midpoint}
            previewMode={previewMode}
          />
        ) : null}
      </div>
    </div>
  );
}
