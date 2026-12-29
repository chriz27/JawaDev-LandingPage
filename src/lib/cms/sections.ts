import type { Prisma } from "@prisma/client";
import sanitizeHtml from "sanitize-html";
import { z } from "zod";
import { getDb } from "@/lib/db";

export type SectionType =
  | "system_default"
  | "banner_cta"
  | "content_grid"
  | "custom_html";
export type SectionPosition =
  | "layout_top"
  | "main"
  | "after_hero"
  | "before_footer"
  | "layout_bottom";

export type SystemSectionKey =
  | "sys_navbar"
  | "sys_hero"
  | "sys_projects"
  | "sys_articles"
  | "sys_tech"
  | "sys_partners"
  | "sys_cta_banner"
  | "sys_contact"
  | "sys_footer";

export interface BannerCtaPayload {
  title: string;
  description: string;
  buttonLabel: string;
  buttonUrl: string;
}

export interface ContentGridItem {
  title: string;
  description: string;
  badge?: string;
}

export interface ContentGridPayload {
  title: string;
  subtitle: string;
  items: ContentGridItem[];
}

export interface SystemSectionDefinition {
  key: SystemSectionKey;
  name: string;
  position?: SectionPosition;
  sortOrder: number;
  defaultContent: Record<string, unknown>;
}

export const SYSTEM_DEFAULT_SECTIONS: SystemSectionDefinition[] = [
  {
    key: "sys_navbar",
    name: "Navbar Utama (Header)",
    position: "layout_top",
    sortOrder: 0,
    defaultContent: {
      subtitle: "open-source lab",
      showThemeToggle: true,
      showGithubButton: true,
      githubLabel: "GitHub Publik",
      bgType: "default",
      bgColor: "#FFFFFF",
      textColor: "",
      buttonBgColor: "",
      buttonTextColor: "",
      links: [
        { label: "Beranda", href: "/#beranda", isDefault: true, sectionKey: "sys_hero", target: "_self" },
        { label: "Proyek", href: "/#proyek", isDefault: true, sectionKey: "sys_projects", target: "_self" },
        { label: "Teknologi", href: "/#teknologi", isDefault: true, sectionKey: "sys_tech", target: "_self" },
        { label: "Kolaborasi", href: "/#kolaborasi", isDefault: true, sectionKey: "sys_partners", target: "_self" },
        { label: "Artikel", href: "/#artikel", isDefault: true, sectionKey: "sys_articles", target: "_self" },
        { label: "Kontak", href: "/#kontak", isDefault: true, sectionKey: "sys_contact", target: "_self" },
      ],
    },
  },
  {
    key: "sys_hero",
    name: "Hero & Cover Utama",
    sortOrder: 1,
    defaultContent: {
      title: "Bangun & Pelajari WebApp Nyata Bersama",
      highlightText: "",
      showHighlight: true,
      subtitle:
        "Halo, aku Arya! Di sini kami meracik aplikasi web yang terbuka di GitHub — mulai dari ide awal (Plan), proses bangun (Progres & Update), hingga alat siap pakai (Rilis) yang ramah pemula dan siap di-deploy gratis ke Vercel.",
      imageUrl: "/images/brand/arya-hero.png",
      showPrimaryButton: true,
      primaryButtonLabel: "Jelajahi Proyek",
      primaryButtonUrl: "/#proyek",
      showSecondaryButton: true,
      secondaryButtonLabel: "Baca Artikel",
      secondaryButtonUrl: "/#artikel",
      showMetrics: true,
      metric1Value: "",
      metric1Label: "Proyek WebApp",
      metric2Value: "",
      metric2Label: "Artikel Panduan",
      metric3Value: "100%",
      metric3Label: "Open-Source",
      metric4Value: "",
      metric4Label: "",
    },
  },
  {
    key: "sys_projects",
    name: "Daftar Proyek WebApp Publik",
    sortOrder: 2,
    defaultContent: {
      title: "Daftar Proyek WebApp Publik",
      subtitle:
        "Pilih status di bawah untuk melihat aplikasi yang sudah siap dipakai, sedang dirakit, baru diperbarui, atau masih dalam tahap perencanaan ide.",
      showStatusTabs: true,
      maxItems: 6,
      columnsDesktop: 3,
      showViewAllButton: true,
      viewAllLabel: "Lihat Semua Proyek →",
      viewAllUrl: "/proyek",
    },
  },
  {
    key: "sys_articles",
    name: "Blog & Artikel Teknologi",
    sortOrder: 3,
    defaultContent: {
      title: "Blog & Artikel Teknologi",
      subtitle:
        "Catatan belajar, bedah kode open-source, dan panduan praktis membangun aplikasi web.",
      maxItems: 3,
      columnsDesktop: 3,
      showViewAllButton: true,
      viewAllLabel: "Lihat Semua Artikel →",
      viewAllUrl: "/blog",
    },
  },
  {
    key: "sys_tech",
    name: "Teknologi, Framework & AI",
    sortOrder: 4,
    defaultContent: {
      title: "Teknologi, Framework & AI",
      subtitle:
        "Tumpukan teknologi modern dan asisten AI yang kami pakai sehari-hari agar setiap WebApp tetap ringan, mudah dipelajari pemula, dan siap di-deploy gratis.",
      autoPlay: true,
      autoPlaySeconds: 5,
      items: [
        {
          name: "Tailwind CSS",
          desc: "Sistem desain responsif modern & dark mode konsisten.",
          iconKey: "tailwind",
        },
        {
          name: "Next.js & React",
          desc: "Arsitektur full-stack SSR cepat dan ramah SEO publik.",
          iconKey: "code",
        },
        {
          name: "Google Gemini AI",
          desc: "Asisten AI untuk eksplorasi arsitektur & produktivitas kode.",
          iconKey: "sparkle",
        },
        {
          name: "Vercel Cloud",
          desc: "Hosting gratis instan dengan edge network global & cron.",
          iconKey: "cloud",
        },
        {
          name: "Supabase Postgres",
          desc: "Database PostgreSQL terkelola dengan RLS & Cloud Storage.",
          iconKey: "database",
        },
        {
          name: "TypeScript & Prisma",
          desc: "Keamanan tipe end-to-end & query database anti-SQLi.",
          iconKey: "shield",
        },
      ],
    },
  },
  {
    key: "sys_partners",
    name: "Partnership & Kolaborasi",
    sortOrder: 5,
    defaultContent: {
      title: "Partnership & Kolaborasi",
      subtitle:
        "Ruang terbuka bagi komunitas, UMKM, maupun kreator teknologi yang ingin berkolaborasi mengembangkan WebApp bermanfaat.",
      marqueeRows: 2,
      showCtaButton: true,
      ctaLabel: "Ajukan Kolaborasi",
      ctaUrl: "/#kontak",
      items: [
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
      ],
    },
  },
  {
    key: "sys_cta_banner",
    name: "Banner CTA Deploy Gratis",
    sortOrder: 6,
    defaultContent: {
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
    },
  },
  {
    key: "sys_contact",
    name: "Kontak & Sosial Media",
    sortOrder: 7,
    defaultContent: {
      title: "Kontak & Sosial Media",
      subtitle:
        "Punya pertanyaan seputar kode, ingin kolaborasi, atau sekadar menyapa tim kami? Hubungi kami melalui kanal resmi berikut.",
      displayMode: "card",
      columnsDesktop: 5,
      showIcons: true,
      showSubtitle: true,
    },
  },
  {
    key: "sys_footer",
    name: "Footer Utama",
    position: "layout_bottom",
    sortOrder: 999,
    defaultContent: {
      showBrandName: true,
      copyrightText: "",
      tagline: "",
      alignment: "between",
      bgType: "default",
      bgColor: "#F1F5F9",
      textColor: "",
    },
  },
];

export const SYSTEM_SECTION_KEYS = new Set<string>(
  SYSTEM_DEFAULT_SECTIONS.map((s) => s.key)
);

export function isLayoutChromeSection(sec: {
  key?: string;
  position?: string;
}): boolean {
  return (
    sec.key === "sys_navbar" ||
    sec.key === "sys_footer" ||
    sec.position === "layout_top" ||
    sec.position === "layout_bottom"
  );
}

export function isSystemDefaultSection(sec: {
  type: string;
  key?: string;
}): boolean {
  return (
    sec.type === "system_default" ||
    Boolean(sec.key && SYSTEM_SECTION_KEYS.has(sec.key))
  );
}

/**
 * Memastikan halaman `home` dan seluruh 7 section bawaan landing page terdaftar di DB.
 */
export async function ensureHomePageWithDefaultSections() {
  const db = getDb();
  const homePage = await db.page.upsert({
    where: { slug: "home" },
    update: {},
    create: { slug: "home", title: "Landing Page Utama", isActive: true },
  });

  const existing = await db.pageSection.findMany({
    where: { pageId: homePage.id },
    select: { key: true },
  });
  const existingKeys = new Set(existing.map((e) => e.key));

  const missing = SYSTEM_DEFAULT_SECTIONS.filter(
    (def) => !existingKeys.has(def.key)
  );
  if (missing.length > 0) {
    await db.pageSection.createMany({
      data: missing.map((def) => ({
        pageId: homePage.id,
        key: def.key,
        name: def.name,
        type: "system_default",
        position: def.position ?? "main",
        contentJson: def.defaultContent as Prisma.InputJsonValue,
        customHtmlSanitized: null,
        sortOrder: def.sortOrder,
        isActive: true,
      })),
      skipDuplicates: true,
    });
  }

  return homePage;
}

export const sectionCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama section minimal 2 karakter.")
    .max(80, "Nama section maksimal 80 karakter."),
  type: z.enum(["banner_cta", "content_grid", "custom_html"]),
  position: z.enum(["main", "after_hero", "before_footer"]).default("main"),
});

export const sectionUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  position: z
    .enum(["layout_top", "main", "after_hero", "before_footer", "layout_bottom"])
    .default("main"),
  isActive: z.boolean(),
  contentJson: z.record(z.unknown()).optional(),
  customHtml: z.string().max(30000).optional(),
  sectionVisibilityMap: z.record(z.boolean()).optional(),
});

export const sectionReorderSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1).max(50),
});

/**
 * Sanitasi HTML khusus section halaman (ADR-004):
 * - Mengizinkan tag tata letak standar + class Tailwind.
 * - Memblokir keras <script>, <iframe>, <object>, <embed>, <form>, <style>,
 *   event handler inline (on*), dan skema javascript:.
 */
export function sanitizeSectionHtml(dirtyHtml: string): string {
  return sanitizeHtml(dirtyHtml || "", {
    allowedTags: [
      "section",
      "div",
      "span",
      "h2",
      "h3",
      "h4",
      "p",
      "br",
      "hr",
      "ul",
      "ol",
      "li",
      "strong",
      "em",
      "b",
      "i",
      "a",
      "img",
      "blockquote",
      "code",
      "pre",
    ],
    allowedAttributes: {
      "*": ["class"],
      a: ["href", "title", "target", "rel", "class"],
      img: ["src", "alt", "title", "width", "height", "loading", "class"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: {
      img: ["http", "https"],
    },
    disallowedTagsMode: "discard",
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href ?? "";
        const isExternal =
          href.startsWith("http://") || href.startsWith("https://");
        return {
          tagName,
          attribs: {
            ...attribs,
            ...(isExternal
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {}),
          },
        };
      },
    },
  });
}

export function getDefaultSectionPayload(
  type: SectionType,
  key?: string
): {
  contentJson: Record<string, unknown>;
  customHtmlSanitized: string | null;
} {
  if (type === "system_default") {
    const found = SYSTEM_DEFAULT_SECTIONS.find((s) => s.key === key);
    return {
      contentJson: found ? { ...found.defaultContent } : {},
      customHtmlSanitized: null,
    };
  }

  if (type === "banner_cta") {
    return {
      contentJson: {
        title: "Kolaborasi Proyek Open-Source Bersama JawaDev",
        subtitle:
          "Punya ide aplikasi web bermanfaat untuk komunitas atau UMKM? Mari bangun bersama secara terbuka.",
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
        buttonLabel: "Jelajahi Proyek",
        buttonUrl: "/#proyek",
        buttonBgColor: "#FFFFFF",
        buttonTextColor: "#0F254A",
      },
      customHtmlSanitized: null,
    };
  }

  if (type === "content_grid") {
    return {
      contentJson: {
        title: "Teknologi & Ekosistem Utama",
        subtitle:
          "Tumpukan teknologi modern yang ringan, ramah pemula, dan siap di-deploy gratis di Vercel.",
        alignment: "left",
        columnsDesktop: 3,
        overflowBehavior: "grid",
        autoPlaySeconds: 5,
        titleColor: "",
        subtitleColor: "",
        cardBgColor: "",
        cardBorderColor: "",
        cardTitleColor: "",
        cardDescColor: "",
        items: [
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
        ],
      },
      customHtmlSanitized: null,
    };
  }

  return {
    contentJson: {},
    customHtmlSanitized: sanitizeSectionHtml(
      `<div class="rounded-[16px] border border-outline-variant bg-surface-card p-6">
  <h3 class="font-heading text-xl font-bold text-primary">Blok HTML Aman</h3>
  <p class="mt-2 text-sm text-on-surface-variant">Anda dapat menyesuaikan tata letak menggunakan class Tailwind CSS. Tag script dan event handler berbahaya otomatis dibersihkan di server.</p>
</div>`
    ),
  };
}
