import type { ReactNode } from "react";
import { normalizeHexColor } from "@/components/public/tech-icons";

export type SectionBgType = "default" | "color" | "image";

export interface SectionBackgroundConfig {
  bgType: SectionBgType;
  bgColor: string;
  bgImageUrl: string;
  bgOverlayOpacity: number;
}

export const DEFAULT_SECTION_BACKGROUND: SectionBackgroundConfig = {
  bgType: "default",
  bgColor: "#F8FAFC",
  bgImageUrl: "",
  bgOverlayOpacity: 45,
};

export function parseSectionBackground(
  contentJson: Record<string, unknown>
): SectionBackgroundConfig {
  const rawType = contentJson.bgType;
  const bgType: SectionBgType =
    rawType === "color" || rawType === "image" ? rawType : "default";

  const bgColor =
    normalizeHexColor(
      typeof contentJson.bgColor === "string" ? contentJson.bgColor : undefined
    ) ?? DEFAULT_SECTION_BACKGROUND.bgColor;

  const bgImageUrl =
    typeof contentJson.bgImageUrl === "string"
      ? contentJson.bgImageUrl.trim()
      : "";

  const rawOverlay = Number(contentJson.bgOverlayOpacity);
  const bgOverlayOpacity =
    Number.isFinite(rawOverlay) && rawOverlay >= 0 && rawOverlay <= 85
      ? Math.round(rawOverlay)
      : DEFAULT_SECTION_BACKGROUND.bgOverlayOpacity;

  return {
    bgType,
    bgColor,
    bgImageUrl,
    bgOverlayOpacity,
  };
}

interface SectionBackgroundWrapperProps {
  background: SectionBackgroundConfig;
  className?: string;
  children: ReactNode;
}

export function SectionBackgroundWrapper({
  background,
  className = "",
  children,
}: SectionBackgroundWrapperProps) {
  const useColor = background.bgType === "color";
  const useImage =
    background.bgType === "image" && Boolean(background.bgImageUrl);

  if (!useColor && !useImage) {
    return <div className={`w-full ${className}`}>{children}</div>;
  }

  return (
    <div
      style={{
        backgroundColor: background.bgColor,
        ...(useImage
          ? {
              backgroundImage: `url("${background.bgImageUrl.replace(/"/g, "")}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : {}),
      }}
      className={`relative w-full overflow-hidden ${className}`}
    >
      {useImage && background.bgOverlayOpacity > 0 ? (
        <div
          aria-hidden="true"
          style={{
            backgroundColor: `rgba(8, 15, 30, ${background.bgOverlayOpacity / 100})`,
          }}
          className="pointer-events-none absolute inset-0"
        />
      ) : null}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
