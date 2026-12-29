import Image from "next/image";
import { Button } from "@/components/ui/Button";

export interface HeroCoverConfig {
  title: string;
  highlightText?: string;
  showHighlight?: boolean;
  subtitle: string;
  imageUrl: string | null;
  showPrimaryButton?: boolean;
  primaryButtonLabel?: string;
  primaryButtonUrl?: string;
  showSecondaryButton?: boolean;
  secondaryButtonLabel?: string;
  secondaryButtonUrl?: string;
  showMetrics?: boolean;
  metric1Value?: string;
  metric1Label?: string;
  metric2Value?: string;
  metric2Label?: string;
  metric3Value?: string;
  metric3Label?: string;
  metric4Value?: string;
  metric4Label?: string;
}

interface HeroCoverSectionProps {
  config: HeroCoverConfig;
  siteName: string;
  totalProjects: number;
  totalArticles: number;
  previewMode?: boolean;
  forceMobileLayout?: boolean;
}

export const DEFAULT_HERO_TITLE = "Bangun & Pelajari WebApp Nyata Bersama";
export const DEFAULT_HERO_SUBTITLE =
  "Halo, aku Arya! Di sini kami meracik aplikasi web yang terbuka di GitHub — mulai dari ide awal (Plan), proses bangun (Progres & Update), hingga alat siap pakai (Rilis) yang ramah pemula dan siap di-deploy gratis ke Vercel.";

export function parseHeroCoverConfig(
  contentJson: Record<string, unknown>,
  fallbackImageUrl: string | null
): HeroCoverConfig {
  const titleRaw =
    typeof contentJson.title === "string" && contentJson.title.trim()
      ? contentJson.title.trim()
      : DEFAULT_HERO_TITLE;

  const hasCustomImageField = typeof contentJson.imageUrl === "string";
  const imageUrl = hasCustomImageField
    ? (contentJson.imageUrl as string).trim() || null
    : fallbackImageUrl;

  const rawPrimaryUrl =
    typeof contentJson.primaryButtonUrl === "string"
      ? contentJson.primaryButtonUrl.trim()
      : "";
  const primaryButtonUrl =
    !rawPrimaryUrl || rawPrimaryUrl === "#" ? "/#proyek" : rawPrimaryUrl;

  const rawSecondaryUrl =
    typeof contentJson.secondaryButtonUrl === "string"
      ? contentJson.secondaryButtonUrl.trim()
      : "";
  const secondaryButtonUrl =
    !rawSecondaryUrl ||
    rawSecondaryUrl === "#" ||
    rawSecondaryUrl === "#blog" ||
    rawSecondaryUrl === "/#blog"
      ? "/#artikel"
      : rawSecondaryUrl;

  return {
    title: titleRaw,
    highlightText:
      typeof contentJson.highlightText === "string"
        ? contentJson.highlightText.trim()
        : "",
    showHighlight: contentJson.showHighlight !== false,
    subtitle:
      typeof contentJson.subtitle === "string"
        ? contentJson.subtitle.trim()
        : DEFAULT_HERO_SUBTITLE,
    imageUrl,
    showPrimaryButton: contentJson.showPrimaryButton !== false,
    primaryButtonLabel:
      typeof contentJson.primaryButtonLabel === "string" &&
      contentJson.primaryButtonLabel.trim()
        ? contentJson.primaryButtonLabel.trim()
        : "Jelajahi Proyek",
    primaryButtonUrl,
    showSecondaryButton: contentJson.showSecondaryButton !== false,
    secondaryButtonLabel:
      typeof contentJson.secondaryButtonLabel === "string" &&
      contentJson.secondaryButtonLabel.trim()
        ? contentJson.secondaryButtonLabel.trim()
        : "Baca Artikel",
    secondaryButtonUrl,
    showMetrics: contentJson.showMetrics !== false,
    metric1Value:
      typeof contentJson.metric1Value === "string"
        ? contentJson.metric1Value.trim()
        : "",
    metric1Label:
      typeof contentJson.metric1Label === "string" &&
      contentJson.metric1Label.trim()
        ? contentJson.metric1Label.trim()
        : "Proyek WebApp",
    metric2Value:
      typeof contentJson.metric2Value === "string"
        ? contentJson.metric2Value.trim()
        : "",
    metric2Label:
      typeof contentJson.metric2Label === "string" &&
      contentJson.metric2Label.trim()
        ? contentJson.metric2Label.trim()
        : "Artikel Panduan",
    metric3Value:
      typeof contentJson.metric3Value === "string" &&
      contentJson.metric3Value.trim()
        ? contentJson.metric3Value.trim()
        : "100%",
    metric3Label:
      typeof contentJson.metric3Label === "string" &&
      contentJson.metric3Label.trim()
        ? contentJson.metric3Label.trim()
        : "Open-Source",
    metric4Value:
      typeof contentJson.metric4Value === "string"
        ? contentJson.metric4Value.trim()
        : "",
    metric4Label:
      typeof contentJson.metric4Label === "string"
        ? contentJson.metric4Label.trim()
        : "",
  };
}

export function HeroCoverSection({
  config,
  siteName,
  totalProjects,
  totalArticles,
  previewMode = false,
  forceMobileLayout = false,
}: HeroCoverSectionProps) {
  const showHighlight = config.showHighlight !== false;
  const resolvedHighlight = config.highlightText?.trim() || siteName;

  const showPrimary = config.showPrimaryButton !== false;
  const primaryLabel = config.primaryButtonLabel?.trim() || "Jelajahi Proyek";
  const primaryUrl = config.primaryButtonUrl?.trim() || "/#proyek";

  const showSecondary = config.showSecondaryButton !== false;
  const secondaryLabel = config.secondaryButtonLabel?.trim() || "Baca Artikel";
  const secondaryUrl = config.secondaryButtonUrl?.trim() || "/#artikel";

  const showMetrics = config.showMetrics !== false;
  const metric1Val = config.metric1Value?.trim() || String(totalProjects);
  const metric1Lbl = config.metric1Label?.trim() || "Proyek WebApp";
  const metric2Val = config.metric2Value?.trim() || String(totalArticles);
  const metric2Lbl = config.metric2Label?.trim() || "Artikel Panduan";
  const metric3Val = config.metric3Value?.trim() || "100%";
  const metric3Lbl = config.metric3Label?.trim() || "Open-Source";
  const metric4Val = config.metric4Value?.trim() || "";
  const metric4Lbl = config.metric4Label?.trim() || "";
  const hasMetric4 = Boolean(metric4Val || metric4Lbl);

  const gridClass = forceMobileLayout
    ? "grid grid-cols-1 gap-6"
    : "grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center lg:gap-x-10 lg:gap-y-6";
  const titleWrapClass = forceMobileLayout
    ? "order-1"
    : "order-1 lg:col-span-7 lg:row-start-1";
  const photoWrapClass = forceMobileLayout
    ? "order-2"
    : "order-2 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1";
  const bodyWrapClass = forceMobileLayout
    ? "order-3 space-y-6"
    : "order-3 space-y-6 lg:col-span-7 lg:row-start-2";
  const headingClass = forceMobileLayout
    ? "font-heading text-[32px] font-bold leading-[1.18] tracking-tight text-primary"
    : "font-heading text-[32px] font-bold leading-[1.18] tracking-tight text-primary sm:text-5xl sm:leading-[1.15]";
  const frameAspectClass = forceMobileLayout
    ? "relative aspect-[4/3] w-full overflow-hidden rounded-[20px]"
    : "relative aspect-[4/3] w-full overflow-hidden rounded-[20px] sm:aspect-square";

  return (
    <section
      id={previewMode ? undefined : "beranda"}
      className={`scroll-mt-24 ${gridClass}`}
    >
      <div className={titleWrapClass}>
        <h1 className={headingClass}>
          {config.title}
          {showHighlight && resolvedHighlight ? (
            <>
              {" "}
              <span className="text-secondary">{resolvedHighlight}</span>.
            </>
          ) : null}
        </h1>
      </div>

      <div className={photoWrapClass}>
        <div className={frameAspectClass}>
          {config.imageUrl ? (
            previewMode ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={config.imageUrl}
                alt={`Cover — ${siteName}`}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <Image
                src={config.imageUrl}
                alt={`Cover — ${siteName}`}
                fill
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover object-center"
                priority
              />
            )
          ) : null}
        </div>
      </div>

      <div className={bodyWrapClass}>
        {config.subtitle ? (
          <p className="max-w-2xl text-base leading-relaxed text-on-surface-variant sm:text-lg">
            {config.subtitle}
          </p>
        ) : null}

        {showPrimary || showSecondary ? (
          <div className="flex flex-wrap items-center gap-3">
            {showPrimary ? (
              previewMode ? (
                <span className="inline-flex items-center justify-center gap-2 rounded-[12px] bg-secondary px-5 py-2.5 text-sm font-semibold text-on-secondary shadow-sm">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="3" y="3" width="7" height="7" rx="1" />
                    <rect x="14" y="3" width="7" height="7" rx="1" />
                    <rect x="3" y="14" width="7" height="7" rx="1" />
                    <rect x="14" y="14" width="7" height="7" rx="1" />
                  </svg>
                  {primaryLabel}
                </span>
              ) : (
                <Button href={primaryUrl} variant="secondary">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="3" y="3" width="7" height="7" rx="1" />
                    <rect x="14" y="3" width="7" height="7" rx="1" />
                    <rect x="3" y="14" width="7" height="7" rx="1" />
                    <rect x="14" y="14" width="7" height="7" rx="1" />
                  </svg>
                  {primaryLabel}
                </Button>
              )
            ) : null}

            {showSecondary ? (
              previewMode ? (
                <span className="inline-flex items-center justify-center gap-2 rounded-[12px] border border-outline-variant bg-surface-card px-5 py-2.5 text-sm font-semibold text-on-surface">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                  </svg>
                  {secondaryLabel}
                </span>
              ) : (
                <Button href={secondaryUrl} variant="outline">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                  </svg>
                  {secondaryLabel}
                </Button>
              )
            ) : null}
          </div>
        ) : null}

        {showMetrics ? (
          <div
            className={`grid gap-4 border-t border-outline-variant/60 pt-6 ${
              hasMetric4
                ? forceMobileLayout
                  ? "max-w-md grid-cols-2"
                  : "max-w-xl grid-cols-2 sm:grid-cols-4"
                : "max-w-md grid-cols-3"
            }`}
          >
            <div>
              <p className="font-heading text-2xl font-bold text-primary">
                {metric1Val}
              </p>
              <p className="text-xs text-on-surface-variant">{metric1Lbl}</p>
            </div>
            <div>
              <p className="font-heading text-2xl font-bold text-primary">
                {metric2Val}
              </p>
              <p className="text-xs text-on-surface-variant">{metric2Lbl}</p>
            </div>
            <div>
              <p className="font-heading text-2xl font-bold text-secondary">
                {metric3Val}
              </p>
              <p className="text-xs text-on-surface-variant">{metric3Lbl}</p>
            </div>
            {hasMetric4 ? (
              <div>
                <p className="font-heading text-2xl font-bold text-primary">
                  {metric4Val}
                </p>
                <p className="text-xs text-on-surface-variant">{metric4Lbl}</p>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
