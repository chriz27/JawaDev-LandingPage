import { describe, expect, it } from "vitest";
import {
  buildContactCardsFromMap,
  extractChannelUsername,
  mergeSocialLinks,
  parseContactSectionConfig,
} from "@/components/public/ContactSectionView";
import { parseContentGridConfig } from "@/components/public/ContentGridSectionView";
import { parseCtaBannerConfig } from "@/components/public/CtaBannerSectionView";
import { parseHeroCoverConfig } from "@/components/public/HeroCoverSection";
import {
  normalizeNavbarLinks,
  resolveNavbarGithubUrl,
  resolveVisibleNavbarLinks,
  shouldShowNavbarGithubButton,
} from "@/components/public/PublicNavbarView";
import { parseSectionBackground } from "@/components/public/SectionBackgroundWrapper";
import { resolveExternalIconUrl } from "@/components/public/tech-icons";
import { verifyCronSecret } from "@/lib/cms/publishing";
import {
  SYSTEM_DEFAULT_SECTIONS,
  getDefaultSectionPayload,
  isLayoutChromeSection,
  isSystemDefaultSection,
  sanitizeSectionHtml,
  sectionCreateSchema,
  sectionUpdateSchema,
} from "@/lib/cms/sections";

describe("Fase 5 — Keamanan Cron Scheduled Publishing", () => {
  it("menerima Bearer token yang cocok dan menolak token salah/kosong", () => {
    const secret = "super-secret-cron-token-2026";
    expect(verifyCronSecret(`Bearer ${secret}`, secret)).toBe(true);
    expect(verifyCronSecret("Bearer salah-token", secret)).toBe(false);
    expect(verifyCronSecret(null, secret)).toBe(false);
    expect(verifyCronSecret(`Bearer ${secret}`, "")).toBe(false);
  });
});

describe("Fase 5 — Sanitasi HTML Section & Validasi Page Builder", () => {
  it("menghapus script, iframe, form, on* handlers, dan javascript: URL sambil menjaga class Tailwind", () => {
    const dirty = `
      <div class="rounded-[16px] p-6" onclick="alert(1)">
        <h3 class="text-xl font-bold">Judul Aman</h3>
        <script>alert('xss')</script>
        <iframe src="https://evil.example"></iframe>
        <a href="javascript:alert(2)">Link Jahat</a>
        <a href="https://jawadev.id" class="text-blue-600">Link Aman</a>
      </div>
    `;
    const clean = sanitizeSectionHtml(dirty);

    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("<iframe");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain('class="rounded-[16px] p-6"');
    expect(clean).toContain('rel="noopener noreferrer"');
  });

  it("memvalidasi pembuatan section dan menyediakan template bawaan untuk 3 tipe", () => {
    expect(
      sectionCreateSchema.safeParse({
        name: "Banner Komunitas",
        type: "banner_cta",
        position: "before_footer",
      }).success
    ).toBe(true);

    expect(
      sectionCreateSchema.safeParse({
        name: "X",
        type: "unknown_type",
      }).success
    ).toBe(false);

    expect(getDefaultSectionPayload("banner_cta").contentJson).toHaveProperty(
      "title"
    );
    expect(getDefaultSectionPayload("content_grid").contentJson).toHaveProperty(
      "items"
    );
    expect(
      getDefaultSectionPayload("custom_html").customHtmlSanitized
    ).toContain("Blok HTML Aman");
  });

  it("mendefinisikan 9 komponen bawaan (Navbar, 7 section konten, Footer) dan melindunginya dari penghapusan", () => {
    expect(SYSTEM_DEFAULT_SECTIONS).toHaveLength(9);
    expect(
      isSystemDefaultSection({ type: "system_default", key: "sys_navbar" })
    ).toBe(true);
    expect(
      isSystemDefaultSection({ type: "system_default", key: "sys_footer" })
    ).toBe(true);
    expect(isLayoutChromeSection({ key: "sys_navbar" })).toBe(true);
    expect(isLayoutChromeSection({ key: "sys_footer" })).toBe(true);
    expect(isLayoutChromeSection({ key: "sys_hero", position: "main" })).toBe(
      false
    );
    expect(
      isSystemDefaultSection({ type: "banner_cta", key: "sys_projects" })
    ).toBe(true);
    expect(
      isSystemDefaultSection({ type: "custom_html", key: "sec_custom_123" })
    ).toBe(false);
    expect(
      getDefaultSectionPayload("system_default", "sys_navbar").contentJson
    ).toHaveProperty("links");
  });

  it("menjaga 6 menu bawaan Navbar tetap ada, menyinkronkan section tambahan (auto-hide saat draft), dan mendukung Link Eksternal", () => {
    const customSections = [
      { key: "faq-1234", name: "FAQ Layanan", isActive: true },
      { key: "draft-5678", name: "Draft Promo", isActive: false },
    ];
    const normalized = normalizeNavbarLinks(
      [
        { label: "Beranda Utama", href: "/", isDefault: true, sectionKey: "sys_hero" },
        { label: "Artikel", href: "/blog", isDefault: true, sectionKey: "sys_articles" },
        { label: "Docs", href: "https://docs.jawadev.id", isDefault: false, target: "_blank" },
        { label: "Portal", href: "https://portal.jawadev.id", isDefault: false, showInNavbar: false, target: "_self" },
      ],
      customSections
    );
    expect(normalized.find((l) => l.sectionKey === "sys_hero")?.href).toBe(
      "/#beranda"
    );
    expect(normalized.find((l) => l.sectionKey === "sys_articles")?.href).toBe(
      "/#artikel"
    );

    const heroCfg = parseHeroCoverConfig(
      { secondaryButtonUrl: "#blog" },
      null
    );
    expect(heroCfg.secondaryButtonUrl).toBe("/#artikel");

    expect(normalized.filter((l) => l.isDefault)).toHaveLength(6);
    expect(normalized.some((l) => l.sectionKey === "faq-1234" && l.href === "/#faq-1234")).toBe(true);
    expect(normalized.some((l) => l.sectionKey === "draft-5678")).toBe(true);
    expect(normalized.find((l) => l.label === "Docs")?.target).toBe("_blank");
    expect(normalized.find((l) => l.label === "Portal")?.target).toBe("_self");
    expect(normalized.find((l) => l.label === "Portal")?.showInNavbar).toBe(false);

    const visible = resolveVisibleNavbarLinks(normalized, {
      sys_hero: true,
      sys_projects: false,
      sys_tech: true,
      sys_partners: false,
      sys_articles: true,
      sys_contact: true,
      "faq-1234": true,
      "draft-5678": false,
    });
    expect(visible.some((l) => l.sectionKey === "sys_projects")).toBe(false);
    expect(visible.some((l) => l.sectionKey === "sys_partners")).toBe(false);
    expect(visible.some((l) => l.sectionKey === "faq-1234")).toBe(true);
    expect(visible.some((l) => l.sectionKey === "draft-5678")).toBe(false);
    expect(visible.some((l) => l.label === "Docs")).toBe(true);
    expect(visible.some((l) => l.label === "Portal")).toBe(false);

    expect(
      sectionUpdateSchema.safeParse({
        name: "Navbar Utama (Header)",
        position: "layout_top",
        isActive: true,
        sectionVisibilityMap: { sys_projects: false, "faq-1234": true },
      }).success
    ).toBe(true);
  });

  it("mengonversi berbagai link & shorthand CDN SVG eksternal beserta warna hex", () => {
    expect(resolveExternalIconUrl("lucide:rocket", "#2563EB")).toBe(
      "https://api.iconify.design/lucide/rocket.svg?color=%232563EB"
    );
    expect(
      resolveExternalIconUrl("https://icon-sets.iconify.design/tabler/bolt/", "#10B981")
    ).toBe("https://api.iconify.design/tabler/bolt.svg?color=%2310B981");
    expect(
      resolveExternalIconUrl("https://lucide.dev/icons/sparkles", "#E11D48")
    ).toBe("https://api.iconify.design/lucide/sparkles.svg?color=%23E11D48");
    expect(
      resolveExternalIconUrl("https://cdn.simpleicons.org/react", "#2563EB")
    ).toBe("https://cdn.simpleicons.org/react/2563EB");
    expect(
      resolveExternalIconUrl("https://github.com/jawadev/assets/blob/main/logo.svg")
    ).toBe("https://raw.githubusercontent.com/jawadev/assets/main/logo.svg");
  });

  it("memvalidasi parser Banner CTA, Grid Konten overflow, Kontak 3 model, dan Background Section", () => {
    const banner = parseCtaBannerConfig({
      title: "Promo",
      description: "Deskripsi lama tetap terbaca",
      backgroundType: "image",
      backgroundImageUrl: "/uploads/bg.webp",
      overlayOpacity: 70,
      buttonBgColor: "#2563eb",
    });
    expect(banner.subtitle).toBe("Deskripsi lama tetap terbaca");
    expect(banner.buttonBgColor).toBe("#2563EB");
    expect(banner.overlayOpacity).toBe(70);

    const grid = parseContentGridConfig({
      columnsDesktop: 4,
      overflowBehavior: "carousel",
      autoPlaySeconds: 6,
    });
    expect(grid.columnsDesktop).toBe(4);
    expect(grid.overflowBehavior).toBe("carousel");
    expect(grid.autoPlaySeconds).toBe(6);

    const contactCfg = parseContactSectionConfig({ displayMode: "logo_username" });
    expect(contactCfg.displayMode).toBe("logo_username");
    expect(extractChannelUsername("social_github", "https://github.com/jawadev")).toBe("@jawadev");
    expect(extractChannelUsername("social_gmail", "halo@jawadev.id")).toBe("halo@jawadev.id");
    const cards = buildContactCardsFromMap({
      social_github: "https://github.com/jawadev",
      social_instagram: "",
    });
    expect(cards).toHaveLength(1);

    const bg = parseSectionBackground({
      bgType: "color",
      bgColor: "#0f254a",
      bgOverlayOpacity: 999,
    });
    expect(bg.bgType).toBe("color");
    expect(bg.bgColor).toBe("#0F254A");
    expect(bg.bgOverlayOpacity).toBe(45);
  });

  it("menyembunyikan tombol GitHub Publik di Navbar saat link GitHub Kontak & Sosial Media kosong dan memakainya otomatis saat terisi", () => {
    expect(resolveNavbarGithubUrl("")).toBe("");
    expect(resolveNavbarGithubUrl("   ")).toBe("");
    expect(resolveNavbarGithubUrl("javascript:alert(1)")).toBe("");
    expect(resolveNavbarGithubUrl("https://github.com/jawadev")).toBe(
      "https://github.com/jawadev"
    );

    expect(shouldShowNavbarGithubButton(true, "")).toBe(false);
    expect(shouldShowNavbarGithubButton(true, "   ")).toBe(false);
    expect(shouldShowNavbarGithubButton(false, "https://github.com/jawadev")).toBe(
      false
    );
    expect(shouldShowNavbarGithubButton(true, "https://github.com/jawadev")).toBe(
      true
    );

    // Saat Kontak & Sosial Media mengosongkan social_github, tombol harus ikut kosong/hide
    const cleared = mergeSocialLinks(
      { social_github: "https://github.com/lama" },
      { social_github: "" }
    );
    expect(cleared.social_github).toBe("");
    expect(shouldShowNavbarGithubButton(true, cleared.social_github)).toBe(false);

    // Saat Kontak & Sosial Media mengisi social_github, tombol otomatis memakai link tersebut
    const updated = mergeSocialLinks(
      { social_github: "https://github.com/lama" },
      { social_github: "https://github.com/jawadev-baru" }
    );
    expect(updated.social_github).toBe("https://github.com/jawadev-baru");
    expect(shouldShowNavbarGithubButton(true, updated.social_github)).toBe(true);
  });
});
