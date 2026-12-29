import {
  ContentGridSectionView,
  parseContentGridConfig,
} from "@/components/public/ContentGridSectionView";
import {
  CtaBannerSectionView,
  parseCtaBannerConfig,
} from "@/components/public/CtaBannerSectionView";

export interface PublicSectionItem {
  id: string;
  name: string;
  type: string;
  position: string;
  contentJson: unknown;
  customHtmlSanitized: string | null;
}

export function DynamicSectionRenderer({
  sections,
  embedded = false,
}: {
  sections: PublicSectionItem[];
  embedded?: boolean;
}) {
  if (sections.length === 0) return null;

  return (
    <div className={embedded ? "space-y-10" : "mt-16 space-y-10"}>
      {sections.map((section) => {
        const data =
          section.contentJson &&
          typeof section.contentJson === "object" &&
          !Array.isArray(section.contentJson)
            ? (section.contentJson as Record<string, unknown>)
            : {};

        if (section.type === "banner_cta") {
          return (
            <CtaBannerSectionView
              key={section.id}
              config={parseCtaBannerConfig(data)}
            />
          );
        }

        if (section.type === "content_grid") {
          return (
            <ContentGridSectionView
              key={section.id}
              config={parseContentGridConfig(data, section.name)}
            />
          );
        }

        if (section.type === "custom_html" && section.customHtmlSanitized) {
          return (
            <section
              key={section.id}
              dangerouslySetInnerHTML={{ __html: section.customHtmlSanitized }}
            />
          );
        }

        return null;
      })}
    </div>
  );
}
