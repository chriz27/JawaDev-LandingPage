"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { ButtonLoadingContent } from "@/components/ui/SpinnerIcon";
import {
  ArticlesSectionView,
  parseArticlesSectionConfig,
  type ArticleCardItem,
  type ArticlesSectionConfig,
} from "@/components/public/ArticlesSectionView";
import {
  ContactSectionView,
  EMPTY_SOCIAL_LINKS,
  SOCIAL_CHANNEL_FIELDS,
  SocialBrandLogo,
  buildContactCardsFromMap,
  parseContactSectionConfig,
  type ContactDisplayMode,
  type ContactSectionConfig,
  type SocialLinksMap,
} from "@/components/public/ContactSectionView";
import {
  ContentGridSectionView,
  parseContentGridConfig,
  type ContentGridConfig,
  type ContentGridOverflowMode,
} from "@/components/public/ContentGridSectionView";
import {
  CtaBannerSectionView,
  parseCtaBannerConfig,
  type BannerFontFamily,
  type BannerSubtitleSize,
  type BannerTitleSize,
  type CtaBannerConfig,
} from "@/components/public/CtaBannerSectionView";
import { DynamicSectionRenderer } from "@/components/public/DynamicSectionRenderer";
import {
  HeroCoverSection,
  parseHeroCoverConfig,
  type HeroCoverConfig,
} from "@/components/public/HeroCoverSection";
import {
  ProjectsSectionView,
  parseProjectsSectionConfig,
  type ProjectCardItem,
  type ProjectStatusCounts,
  type ProjectsSectionConfig,
} from "@/components/public/ProjectsSectionView";
import {
  PublicFooterView,
  parseFooterSectionConfig,
  type FooterAlignment,
  type FooterSectionConfig,
} from "@/components/public/PublicFooterView";
import {
  PublicNavbarView,
  parseNavbarSectionConfig,
  type CustomNavbarSectionMeta,
  type NavbarLinkTarget,
  type NavbarSectionConfig,
} from "@/components/public/PublicNavbarView";
import {
  SectionBackgroundWrapper,
  parseSectionBackground,
  type SectionBackgroundConfig,
} from "@/components/public/SectionBackgroundWrapper";
import { SectionBackgroundControl } from "@/components/admin/SectionBackgroundControl";
import { TechIconPickerModal } from "@/components/admin/TechIconPickerModal";
import {
  PartnerLogoIcon,
  getPartnerEffectiveColor,
} from "@/components/public/PartnerLogoMarquee";
import {
  PartnersSectionView,
  parsePartnersSectionConfig,
  type PartnersSectionConfig,
} from "@/components/public/PartnersSectionView";
import { TechIconBadge } from "@/components/public/tech-icons";
import {
  TechSectionView,
  parseTechSectionConfig,
  type TechSectionConfig,
} from "@/components/public/TechSectionView";
import { Card } from "@/components/ui/Card";

interface SectionEditorProps {
  section: {
    id: string;
    key: string;
    name: string;
    type: string;
    position: string;
    isActive: boolean;
    contentJson: Record<string, unknown>;
    customHtmlSanitized: string | null;
  };
  heroContext?: {
    siteName: string;
    totalProjects: number;
    totalArticles: number;
    fallbackImageUrl: string | null;
  };
  projectsContext?: {
    projects: ProjectCardItem[];
    statusCounts: ProjectStatusCounts;
  };
  articlesContext?: {
    articles: ArticleCardItem[];
  };
  contactContext?: {
    initialSocialLinks: SocialLinksMap;
  };
  chromeContext?: {
    siteName: string;
    logoUrl: string;
    githubUrl: string;
    activeSectionKeys: Record<string, boolean>;
    customSections: CustomNavbarSectionMeta[];
  };
}

const SYSTEM_QUICK_LINKS: Record<string, { href: string; label: string }> = {
  sys_projects: { href: "/admin/projects", label: "Kelola Daftar Proyek →" },
  sys_articles: { href: "/admin/articles", label: "Kelola Blog & Artikel →" },
  sys_contact: {
    href: "/admin/settings",
    label: "Atur Kanal Sosial & Kontak →",
  },
};

export function SectionEditor({
  section,
  heroContext,
  projectsContext,
  articlesContext,
  contactContext,
  chromeContext,
}: SectionEditorProps) {
  const router = useRouter();
  const isSystem = section.type === "system_default";

  const isHero = section.key === "sys_hero";
  const isProjects = section.key === "sys_projects";
  const isArticles = section.key === "sys_articles";
  const isTech = section.key === "sys_tech";
  const isPartners = section.key === "sys_partners";
  const isCtaBanner =
    section.key === "sys_cta_banner" || section.type === "banner_cta";
  const isContact = section.key === "sys_contact";
  const isNavbar = section.key === "sys_navbar";
  const isFooter = section.key === "sys_footer";
  const isContentGridTemplate = section.type === "content_grid";
  const isCustomHtmlTemplate = section.type === "custom_html";
  const hasSectionBgControl =
    isHero ||
    isProjects ||
    isArticles ||
    isTech ||
    isPartners ||
    isContact ||
    isContentGridTemplate ||
    isCustomHtmlTemplate;
  const hasRealtimePreview =
    hasSectionBgControl || isCtaBanner || isNavbar || isFooter;

  const initialSectionBg = parseSectionBackground(section.contentJson);
  const [savedSectionBg, setSavedSectionBg] =
    useState<SectionBackgroundConfig>(initialSectionBg);
  const [sectionBg, setSectionBg] =
    useState<SectionBackgroundConfig>(initialSectionBg);

  const [name, setName] = useState(section.name);
  const [isActive, setIsActive] = useState(section.isActive);
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">(
    "desktop"
  );

  // Hero & Cover Utama fields (sys_hero) dengan Preview Realtime + Approval Gate
  const initialHeroConfig = parseHeroCoverConfig(
    section.contentJson,
    heroContext?.fallbackImageUrl ?? "/images/brand/arya-hero.png"
  );
  const [savedHeroSnapshot, setSavedHeroSnapshot] =
    useState<HeroCoverConfig>(initialHeroConfig);
  const [heroConfig, setHeroConfig] =
    useState<HeroCoverConfig>(initialHeroConfig);
  const [uploadingHeroImg, setUploadingHeroImg] = useState(false);

  // Daftar Proyek WebApp Publik fields (sys_projects) dengan Preview Realtime + Approval Gate
  const initialProjectsConfig = parseProjectsSectionConfig(section.contentJson);
  const [savedProjectsSnapshot, setSavedProjectsSnapshot] =
    useState<ProjectsSectionConfig>(initialProjectsConfig);
  const [projectsConfig, setProjectsConfig] = useState<ProjectsSectionConfig>(
    initialProjectsConfig
  );
  const [previewProjectStatus, setPreviewProjectStatus] = useState("");

  // Blog & Artikel Teknologi fields (sys_articles) dengan Preview Realtime + Approval Gate
  const initialArticlesConfig = parseArticlesSectionConfig(section.contentJson);
  const [savedArticlesSnapshot, setSavedArticlesSnapshot] =
    useState<ArticlesSectionConfig>(initialArticlesConfig);
  const [articlesConfig, setArticlesConfig] = useState<ArticlesSectionConfig>(
    initialArticlesConfig
  );

  // Teknologi, Framework & AI fields (sys_tech) dengan Preview Realtime + Approval Gate
  const initialTechConfig = parseTechSectionConfig(section.contentJson);
  const [savedTechSnapshot, setSavedTechSnapshot] =
    useState<TechSectionConfig>(initialTechConfig);
  const [techConfig, setTechConfig] =
    useState<TechSectionConfig>(initialTechConfig);
  const [iconPickerIdx, setIconPickerIdx] = useState<number | null>(null);

  // Partnership & Kolaborasi fields (sys_partners) dengan Preview Realtime + Approval Gate
  const initialPartnersConfig = parsePartnersSectionConfig(section.contentJson);
  const [savedPartnersSnapshot, setSavedPartnersSnapshot] =
    useState<PartnersSectionConfig>(initialPartnersConfig);
  const [partnersConfig, setPartnersConfig] = useState<PartnersSectionConfig>(
    initialPartnersConfig
  );
  const [partnerIconPickerIdx, setPartnerIconPickerIdx] = useState<
    number | null
  >(null);

  // Banner CTA Deploy Gratis fields (sys_cta_banner) dengan Preview Realtime + Approval Gate
  const initialCtaBannerConfig = parseCtaBannerConfig(section.contentJson);
  const [savedCtaBannerSnapshot, setSavedCtaBannerSnapshot] =
    useState<CtaBannerConfig>(initialCtaBannerConfig);
  const [ctaBannerConfig, setCtaBannerConfig] = useState<CtaBannerConfig>(
    initialCtaBannerConfig
  );
  const [uploadingBannerBg, setUploadingBannerBg] = useState(false);

  // Kontak & Sosial Media fields (sys_contact) dengan Preview Realtime + 12 Link Sosial Media + Approval Gate
  const initialContactConfig = parseContactSectionConfig(section.contentJson);
  const initialContactLinks: SocialLinksMap =
    contactContext?.initialSocialLinks ?? EMPTY_SOCIAL_LINKS;
  const [savedContactSnapshot, setSavedContactSnapshot] =
    useState<ContactSectionConfig>(initialContactConfig);
  const [contactConfig, setContactConfig] =
    useState<ContactSectionConfig>(initialContactConfig);
  const [savedContactLinks, setSavedContactLinks] =
    useState<SocialLinksMap>(initialContactLinks);
  const [contactSocialLinks, setContactSocialLinks] =
    useState<SocialLinksMap>(initialContactLinks);

  async function handleBannerBgUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBannerBg(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/media", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        url?: string;
        media?: { url?: string };
        error?: string;
      };
      const uploadedUrl = data.media?.url ?? data.url;
      if (!res.ok || !data.ok || !uploadedUrl) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal mengunggah gambar background banner.",
        });
      } else {
        setCtaBannerConfig((prev) => ({
          ...prev,
          backgroundType: "image",
          backgroundImageUrl: uploadedUrl,
        }));
        setFeedback({
          type: "success",
          text: "Gambar background diperbarui di pratinjau. Klik 'Terapkan' untuk memublikasikan.",
        });
      }
    } finally {
      setUploadingBannerBg(false);
      e.target.value = "";
    }
  }

  // Navbar fields (sys_navbar) dengan Preview Realtime + Approval Gate
  const initialNavbarConfig = parseNavbarSectionConfig(
    section.contentJson,
    chromeContext?.customSections ?? []
  );
  const [savedNavbarSnapshot, setSavedNavbarSnapshot] =
    useState<NavbarSectionConfig>(initialNavbarConfig);
  const [navbarConfig, setNavbarConfig] =
    useState<NavbarSectionConfig>(initialNavbarConfig);
  const initialNavSectionActiveMap: Record<string, boolean> =
    chromeContext?.activeSectionKeys ?? {};
  const [savedNavSectionActiveMap, setSavedNavSectionActiveMap] = useState<
    Record<string, boolean>
  >(initialNavSectionActiveMap);
  const [navSectionActiveMap, setNavSectionActiveMap] = useState<
    Record<string, boolean>
  >(initialNavSectionActiveMap);

  // Footer fields (sys_footer) dengan Preview Realtime + Approval Gate
  const initialFooterConfig = parseFooterSectionConfig(section.contentJson);
  const [savedFooterSnapshot, setSavedFooterSnapshot] =
    useState<FooterSectionConfig>(initialFooterConfig);
  const [footerConfig, setFooterConfig] =
    useState<FooterSectionConfig>(initialFooterConfig);

  // Content Grid template fields (content_grid) dengan Preview Realtime + Kustomisasi Kartu/Ikon/Badge/Warna
  const initialContentGridConfig = parseContentGridConfig(
    section.contentJson,
    section.name
  );
  const [savedContentGridSnapshot, setSavedContentGridSnapshot] =
    useState<ContentGridConfig>(initialContentGridConfig);
  const [contentGridConfig, setContentGridConfig] =
    useState<ContentGridConfig>(initialContentGridConfig);
  const [gridIconPickerIdx, setGridIconPickerIdx] = useState<number | null>(
    null
  );

  // Custom HTML + Gemini AI Generator fields
  const initialCustomHtml = section.customHtmlSanitized ?? "";
  const [customHtml, setCustomHtml] = useState(initialCustomHtml);
  const [previewHtml, setPreviewHtml] = useState(initialCustomHtml);
  const [aiInstruction, setAiInstruction] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [savedCustomHtmlSnapshot, setSavedCustomHtmlSnapshot] =
    useState(initialCustomHtml);

  const hasBgDraftChanges =
    hasSectionBgControl &&
    JSON.stringify(sectionBg) !== JSON.stringify(savedSectionBg);

  const hasDraftChanges =
    hasBgDraftChanges ||
    (isHero &&
      (JSON.stringify(heroConfig) !== JSON.stringify(savedHeroSnapshot) ||
        name !== section.name ||
        isActive !== section.isActive)) ||
    (isProjects &&
      (JSON.stringify(projectsConfig) !==
        JSON.stringify(savedProjectsSnapshot) ||
        name !== section.name ||
        isActive !== section.isActive)) ||
    (isArticles &&
      (JSON.stringify(articlesConfig) !==
        JSON.stringify(savedArticlesSnapshot) ||
        name !== section.name ||
        isActive !== section.isActive)) ||
    (isTech &&
      (JSON.stringify(techConfig) !== JSON.stringify(savedTechSnapshot) ||
        name !== section.name ||
        isActive !== section.isActive)) ||
    (isPartners &&
      (JSON.stringify(partnersConfig) !==
        JSON.stringify(savedPartnersSnapshot) ||
        name !== section.name ||
        isActive !== section.isActive)) ||
    (isCtaBanner &&
      (JSON.stringify(ctaBannerConfig) !==
        JSON.stringify(savedCtaBannerSnapshot) ||
        name !== section.name ||
        isActive !== section.isActive)) ||
    (isContact &&
      (JSON.stringify(contactConfig) !== JSON.stringify(savedContactSnapshot) ||
        JSON.stringify(contactSocialLinks) !==
          JSON.stringify(savedContactLinks) ||
        name !== section.name ||
        isActive !== section.isActive)) ||
    (isNavbar &&
      (JSON.stringify(navbarConfig) !== JSON.stringify(savedNavbarSnapshot) ||
        JSON.stringify(navSectionActiveMap) !==
          JSON.stringify(savedNavSectionActiveMap) ||
        name !== section.name ||
        isActive !== section.isActive)) ||
    (isFooter &&
      (JSON.stringify(footerConfig) !== JSON.stringify(savedFooterSnapshot) ||
        name !== section.name ||
        isActive !== section.isActive)) ||
    (isContentGridTemplate &&
      (JSON.stringify(contentGridConfig) !==
        JSON.stringify(savedContentGridSnapshot) ||
        name !== section.name ||
        isActive !== section.isActive)) ||
    (isCustomHtmlTemplate &&
      (customHtml !== savedCustomHtmlSnapshot ||
        name !== section.name ||
        isActive !== section.isActive));

  function handleDiscardDraft() {
    if (hasSectionBgControl) setSectionBg(savedSectionBg);
    if (isHero) setHeroConfig(savedHeroSnapshot);
    if (isProjects) setProjectsConfig(savedProjectsSnapshot);
    if (isArticles) setArticlesConfig(savedArticlesSnapshot);
    if (isTech) setTechConfig(savedTechSnapshot);
    if (isPartners) setPartnersConfig(savedPartnersSnapshot);
    if (isCtaBanner) setCtaBannerConfig(savedCtaBannerSnapshot);
    if (isContact) {
      setContactConfig(savedContactSnapshot);
      setContactSocialLinks(savedContactLinks);
    }
    if (isNavbar) {
      setNavbarConfig(savedNavbarSnapshot);
      setNavSectionActiveMap(savedNavSectionActiveMap);
    }
    if (isFooter) setFooterConfig(savedFooterSnapshot);
    if (isContentGridTemplate) {
      setContentGridConfig(savedContentGridSnapshot);
    }
    if (isCustomHtmlTemplate) {
      setCustomHtml(savedCustomHtmlSnapshot);
      setPreviewHtml(savedCustomHtmlSnapshot);
    }
    setName(section.name);
    setIsActive(section.isActive);
    setFeedback(null);
  }

  async function handleHeroImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHeroImg(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/media", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        url?: string;
        media?: { url?: string };
        error?: string;
      };
      const uploadedUrl = data.media?.url ?? data.url;
      if (!res.ok || !data.ok || !uploadedUrl) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal mengunggah foto cover.",
        });
      } else {
        setHeroConfig((prev) => ({ ...prev, imageUrl: uploadedUrl }));
        setFeedback({
          type: "success",
          text: "Foto cover diperbarui di pratinjau. Klik 'Terapkan' untuk memublikasikan.",
        });
      }
    } finally {
      setUploadingHeroImg(false);
      e.target.value = "";
    }
  }

  // System Default Section fields
  const [sysTitle, setSysTitle] = useState(
    String(section.contentJson.title ?? "")
  );
  const [sysSubtitle, setSysSubtitle] = useState(
    String(section.contentJson.subtitle ?? "")
  );
  const [sysBtnLabel, setSysBtnLabel] = useState(
    String(section.contentJson.buttonLabel ?? "")
  );
  const [sysBtnUrl, setSysBtnUrl] = useState(
    String(section.contentJson.buttonUrl ?? "")
  );

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function refreshCustomPreview(htmlOverride?: string) {
    const res = await fetch("/api/admin/preview/section", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ html: htmlOverride ?? customHtml }),
    });
    const data = (await res.json()) as { sanitizedHtml?: string };
    if (res.ok && data.sanitizedHtml !== undefined) {
      setPreviewHtml(data.sanitizedHtml);
    }
  }

  async function handleGenerateHtmlAi() {
    if (aiInstruction.trim().length < 5) {
      setFeedback({
        type: "error",
        text: "Tuliskan instruksi HTML yang ingin dibuat (minimal 5 karakter).",
      });
      return;
    }
    setAiGenerating(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "section_html",
          sectionName: name,
          instruction: aiInstruction,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        model?: string;
        result?: { html?: string };
        error?: string;
      };
      if (!res.ok || !data.ok || !data.result?.html) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal men-generate kode HTML dengan Gemini AI.",
        });
      } else {
        setCustomHtml(data.result.html);
        setPreviewHtml(data.result.html);
        setFeedback({
          type: "success",
          text: `Kode HTML aman berhasil dibuat oleh ${data.model ?? "Gemini AI"}. Periksa pratinjau lalu klik Simpan.`,
        });
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Gagal terhubung ke server untuk generate HTML AI.",
      });
    } finally {
      setAiGenerating(false);
    }
  }

  async function handleReset() {
    if (!window.confirm("Reset isi section ini ke bawaan sistem?")) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/pages/sections/${section.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      if (res.ok) {
        router.refresh();
        window.location.reload();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    let contentJson: Record<string, unknown> = {};
    if (isHero) {
      contentJson = {
        title: heroConfig.title,
        highlightText: heroConfig.highlightText ?? "",
        showHighlight: heroConfig.showHighlight !== false,
        subtitle: heroConfig.subtitle,
        imageUrl: heroConfig.imageUrl ?? "",
        showPrimaryButton: heroConfig.showPrimaryButton !== false,
        primaryButtonLabel: heroConfig.primaryButtonLabel ?? "Jelajahi Proyek",
        primaryButtonUrl: heroConfig.primaryButtonUrl ?? "/#proyek",
        showSecondaryButton: heroConfig.showSecondaryButton !== false,
        secondaryButtonLabel: heroConfig.secondaryButtonLabel ?? "Baca Artikel",
        secondaryButtonUrl: heroConfig.secondaryButtonUrl ?? "/#artikel",
        showMetrics: heroConfig.showMetrics !== false,
        metric1Value: heroConfig.metric1Value ?? "",
        metric1Label: heroConfig.metric1Label ?? "Proyek WebApp",
        metric2Value: heroConfig.metric2Value ?? "",
        metric2Label: heroConfig.metric2Label ?? "Artikel Panduan",
        metric3Value: heroConfig.metric3Value ?? "100%",
        metric3Label: heroConfig.metric3Label ?? "Open-Source",
        metric4Value: heroConfig.metric4Value ?? "",
        metric4Label: heroConfig.metric4Label ?? "",
      };
    } else if (isProjects) {
      contentJson = {
        title: projectsConfig.title,
        subtitle: projectsConfig.subtitle,
        showStatusTabs: projectsConfig.showStatusTabs,
        maxItems: projectsConfig.maxItems,
        columnsDesktop: projectsConfig.columnsDesktop,
        showViewAllButton: projectsConfig.showViewAllButton,
        viewAllLabel: projectsConfig.viewAllLabel,
        viewAllUrl: projectsConfig.viewAllUrl,
      };
    } else if (isArticles) {
      contentJson = {
        title: articlesConfig.title,
        subtitle: articlesConfig.subtitle,
        maxItems: articlesConfig.maxItems,
        columnsDesktop: articlesConfig.columnsDesktop,
        showViewAllButton: articlesConfig.showViewAllButton,
        viewAllLabel: articlesConfig.viewAllLabel,
        viewAllUrl: articlesConfig.viewAllUrl,
      };
    } else if (isTech) {
      contentJson = {
        title: techConfig.title,
        subtitle: techConfig.subtitle,
        autoPlay: techConfig.autoPlay,
        autoPlaySeconds: techConfig.autoPlaySeconds,
        items: techConfig.items
          .map((item) => ({
            name: item.name.trim(),
            desc: item.desc.trim(),
            iconKey: item.iconKey,
            ...(item.iconUrl?.trim() ? { iconUrl: item.iconUrl.trim() } : {}),
            ...(item.iconColor?.trim()
              ? { iconColor: item.iconColor.trim() }
              : {}),
          }))
          .filter((item) => item.name),
      };
    } else if (isPartners) {
      contentJson = {
        title: partnersConfig.title,
        subtitle: partnersConfig.subtitle,
        marqueeRows: partnersConfig.marqueeRows,
        showCtaButton: partnersConfig.showCtaButton,
        ctaLabel: partnersConfig.ctaLabel,
        ctaUrl: partnersConfig.ctaUrl,
        items: partnersConfig.items
          .map((item) => ({
            name: item.name.trim(),
            iconKey: item.iconKey,
            ...(item.iconUrl?.trim() ? { iconUrl: item.iconUrl.trim() } : {}),
            ...(item.iconColor?.trim()
              ? { iconColor: item.iconColor.trim() }
              : {}),
            ...(item.url?.trim() ? { url: item.url.trim() } : {}),
          }))
          .filter((item) => item.name),
      };
    } else if (isCtaBanner) {
      contentJson = {
        title: ctaBannerConfig.title,
        subtitle: ctaBannerConfig.subtitle,
        backgroundType: ctaBannerConfig.backgroundType,
        backgroundColor: ctaBannerConfig.backgroundColor,
        backgroundImageUrl: ctaBannerConfig.backgroundImageUrl,
        overlayOpacity: ctaBannerConfig.overlayOpacity,
        titleColor: ctaBannerConfig.titleColor,
        titleFont: ctaBannerConfig.titleFont,
        titleSize: ctaBannerConfig.titleSize,
        subtitleColor: ctaBannerConfig.subtitleColor,
        subtitleFont: ctaBannerConfig.subtitleFont,
        subtitleSize: ctaBannerConfig.subtitleSize,
        showButton: ctaBannerConfig.showButton,
        buttonLabel: ctaBannerConfig.buttonLabel,
        buttonUrl: ctaBannerConfig.buttonUrl,
        buttonBgColor: ctaBannerConfig.buttonBgColor,
        buttonTextColor: ctaBannerConfig.buttonTextColor,
      };
    } else if (isContact) {
      contentJson = {
        title: contactConfig.title,
        subtitle: contactConfig.subtitle,
        displayMode: contactConfig.displayMode,
        columnsDesktop: contactConfig.columnsDesktop,
        showIcons: contactConfig.showIcons,
        showSubtitle: contactConfig.showSubtitle,
        socialLinks: contactSocialLinks,
      };
    } else if (isNavbar) {
      contentJson = {
        subtitle: navbarConfig.subtitle.trim(),
        showThemeToggle: navbarConfig.showThemeToggle,
        showGithubButton: navbarConfig.showGithubButton,
        githubLabel: navbarConfig.githubLabel.trim() || "GitHub Publik",
        bgType: navbarConfig.bgType,
        bgColor: navbarConfig.bgColor,
        textColor: navbarConfig.textColor,
        buttonBgColor: navbarConfig.buttonBgColor,
        buttonTextColor: navbarConfig.buttonTextColor,
        links: navbarConfig.links
          .map((item) => ({
            label: item.label.trim(),
            href: item.href.trim() || "/",
            kind:
              item.kind ??
              (item.isDefault
                ? "default"
                : item.sectionKey
                  ? "custom_section"
                  : "external"),
            isDefault: Boolean(item.isDefault),
            ...(item.sectionKey ? { sectionKey: item.sectionKey } : {}),
            showInNavbar: item.showInNavbar !== false,
            target:
              item.isDefault || item.kind === "custom_section"
                ? "_self"
                : item.target === "_self"
                  ? "_self"
                  : "_blank",
          }))
          .filter((item) => item.label),
      };
    } else if (isFooter) {
      contentJson = {
        showBrandName: footerConfig.showBrandName,
        copyrightText: footerConfig.copyrightText.trim(),
        tagline: footerConfig.tagline.trim(),
        alignment: footerConfig.alignment,
        bgType: footerConfig.bgType,
        bgColor: footerConfig.bgColor,
        textColor: footerConfig.textColor,
      };
    } else if (isSystem) {
      contentJson = {
        title: sysTitle,
        subtitle: sysSubtitle,
        ...(section.key === "sys_cta_banner"
          ? { buttonLabel: sysBtnLabel, buttonUrl: sysBtnUrl }
          : {}),
      };
    } else if (isContentGridTemplate) {
      contentJson = {
        title: contentGridConfig.title,
        subtitle: contentGridConfig.subtitle,
        alignment: contentGridConfig.alignment,
        columnsDesktop: contentGridConfig.columnsDesktop,
        overflowBehavior: contentGridConfig.overflowBehavior,
        autoPlaySeconds: contentGridConfig.autoPlaySeconds,
        titleColor: contentGridConfig.titleColor,
        subtitleColor: contentGridConfig.subtitleColor,
        cardBgColor: contentGridConfig.cardBgColor,
        cardBorderColor: contentGridConfig.cardBorderColor,
        cardTitleColor: contentGridConfig.cardTitleColor,
        cardDescColor: contentGridConfig.cardDescColor,
        items: contentGridConfig.items
          .map((item) => ({
            title: item.title.trim(),
            description: item.description.trim(),
            badge: item.badge.trim(),
            badgeBgColor: item.badgeBgColor.trim(),
            badgeTextColor: item.badgeTextColor.trim(),
            showIcon: item.showIcon,
            iconKey: item.iconKey,
            ...(item.iconUrl?.trim() ? { iconUrl: item.iconUrl.trim() } : {}),
            iconColor: item.iconColor.trim(),
            linkLabel: item.linkLabel.trim(),
            linkUrl: item.linkUrl.trim(),
          }))
          .filter((i) => i.title),
      };
    }

    if (hasSectionBgControl) {
      contentJson = {
        ...contentJson,
        bgType: sectionBg.bgType,
        bgColor: sectionBg.bgColor,
        bgImageUrl: sectionBg.bgImageUrl,
        bgOverlayOpacity: sectionBg.bgOverlayOpacity,
      };
    }

    try {
      const res = await fetch(`/api/admin/pages/sections/${section.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          position: section.position || "main",
          isActive,
          contentJson,
          customHtml: section.type === "custom_html" ? customHtml : undefined,
          sectionVisibilityMap: isNavbar ? navSectionActiveMap : undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.status === 401) {
        setFeedback({
          type: "error",
          text: "Sesi login admin Anda telah berakhir atau terputus. Silakan login ulang di /meadmin lalu simpan kembali.",
        });
      } else if (!res.ok || !data.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal menyimpan pengaturan section.",
        });
      } else {
        if (hasSectionBgControl) {
          setSavedSectionBg(sectionBg);
        }
        if (isHero) {
          setSavedHeroSnapshot(heroConfig);
        }
        if (isProjects) {
          setSavedProjectsSnapshot(projectsConfig);
        }
        if (isArticles) {
          setSavedArticlesSnapshot(articlesConfig);
        }
        if (isTech) {
          setSavedTechSnapshot(techConfig);
        }
        if (isPartners) {
          setSavedPartnersSnapshot(partnersConfig);
        }
        if (isCtaBanner) {
          setSavedCtaBannerSnapshot(ctaBannerConfig);
        }
        if (isContact) {
          setSavedContactSnapshot(contactConfig);
          setSavedContactLinks(contactSocialLinks);
        }
        if (isNavbar) {
          setSavedNavbarSnapshot(navbarConfig);
          setSavedNavSectionActiveMap(navSectionActiveMap);
        }
        if (isFooter) {
          setSavedFooterSnapshot(footerConfig);
        }
        if (isContentGridTemplate) {
          setSavedContentGridSnapshot(contentGridConfig);
        }
        if (isCustomHtmlTemplate) {
          setSavedCustomHtmlSnapshot(customHtml);
        }
        setFeedback({
          type: "success",
          text: hasRealtimePreview
            ? "Perubahan disetujui dan langsung diterapkan ke Landing Page publik."
            : "Pengaturan section berhasil disimpan.",
        });
        if (section.type === "custom_html") {
          await refreshCustomPreview();
        }
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const quickLink = SYSTEM_QUICK_LINKS[section.key];

  return (
    <form
      onSubmit={handleSave}
      className={`mx-auto space-y-6 ${hasRealtimePreview ? "max-w-7xl" : "max-w-5xl"}`}
    >
      {/* PRATINJAU REALTIME (sys_hero & sys_projects) */}
      {hasRealtimePreview ? (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/70 bg-surface-low px-5 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/15 px-2.5 py-0.5 font-code text-[11px] font-bold text-secondary">
                <span className="h-1.5 w-1.5 rounded-full bg-secondary" />
                Pratinjau Realtime
              </span>
              {hasDraftChanges ? (
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  Belum Di-approve — Belum tampil di Landing Page publik
                </span>
              ) : (
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Sinkron dengan Landing Page publik
                </span>
              )}
              {!isActive ? (
                <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-300">
                  Section Disembunyikan
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-1 rounded-[10px] border border-outline-variant bg-surface-card p-0.5">
              <button
                type="button"
                onClick={() => setPreviewViewport("desktop")}
                className={`rounded-[8px] px-2.5 py-1 text-xs font-semibold transition-colors ${
                  previewViewport === "desktop"
                    ? "bg-primary text-on-primary"
                    : "text-on-surface-variant hover:text-primary"
                }`}
              >
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport("mobile")}
                className={`rounded-[8px] px-2.5 py-1 text-xs font-semibold transition-colors ${
                  previewViewport === "mobile"
                    ? "bg-primary text-on-primary"
                    : "text-on-surface-variant hover:text-primary"
                }`}
              >
                Mobile
              </button>
            </div>
          </div>

          <div
            className={`bg-background ${
              previewViewport === "desktop" ? "p-0" : "px-4 py-6"
            }`}
          >
            <div
              className={
                previewViewport === "mobile"
                  ? "mx-auto max-w-[390px] overflow-hidden rounded-[24px] border border-outline-variant/80 bg-background shadow-sm"
                  : "w-full"
              }
            >
              {isNavbar ? (
                <PublicNavbarView
                  config={navbarConfig}
                  siteName={chromeContext?.siteName ?? "JawaDev"}
                  logoUrl={
                    chromeContext?.logoUrl ?? "/images/brand/jawadev-logo.png"
                  }
                  githubUrl={chromeContext?.githubUrl ?? ""}
                  activeSectionKeys={navSectionActiveMap}
                  previewMode
                  forceMobileLayout={previewViewport === "mobile"}
                />
              ) : isFooter ? (
                <PublicFooterView
                  config={footerConfig}
                  siteName={chromeContext?.siteName ?? "JawaDev"}
                  forceMobileLayout={previewViewport === "mobile"}
                />
              ) : isCtaBanner ? (
                <CtaBannerSectionView
                  config={ctaBannerConfig}
                  previewMode
                  forceMobileLayout={previewViewport === "mobile"}
                />
              ) : (
                <SectionBackgroundWrapper
                  background={sectionBg}
                  className={
                    previewViewport === "mobile"
                      ? "p-5"
                      : "px-4 py-8 sm:px-8 sm:py-12"
                  }
                >
                  <div className="mx-auto max-w-7xl">
                    {isHero ? (
                      <HeroCoverSection
                        config={heroConfig}
                        siteName={heroContext?.siteName ?? "JawaDev"}
                        totalProjects={heroContext?.totalProjects ?? 0}
                        totalArticles={heroContext?.totalArticles ?? 0}
                        previewMode
                        forceMobileLayout={previewViewport === "mobile"}
                      />
                    ) : null}

                    {isProjects ? (
                      <ProjectsSectionView
                        config={projectsConfig}
                        projects={projectsContext?.projects ?? []}
                        statusCounts={
                          projectsContext?.statusCounts ?? {
                            semua: 0,
                            rilis: 0,
                            progres: 0,
                            update: 0,
                            plan: 0,
                          }
                        }
                        activeStatus={previewProjectStatus}
                        onSelectPreviewStatus={setPreviewProjectStatus}
                        previewMode
                        forceMobileLayout={previewViewport === "mobile"}
                      />
                    ) : null}

                    {isArticles ? (
                      <ArticlesSectionView
                        config={articlesConfig}
                        articles={articlesContext?.articles ?? []}
                        previewMode
                        forceMobileLayout={previewViewport === "mobile"}
                      />
                    ) : null}

                    {isTech ? (
                      <TechSectionView
                        config={techConfig}
                        previewMode
                        forceMobileLayout={previewViewport === "mobile"}
                      />
                    ) : null}

                    {isPartners ? (
                      <PartnersSectionView
                        config={partnersConfig}
                        previewMode
                        forceMobileLayout={previewViewport === "mobile"}
                      />
                    ) : null}

                    {isContact ? (
                      <ContactSectionView
                        config={contactConfig}
                        cards={buildContactCardsFromMap(contactSocialLinks)}
                        previewMode
                        forceMobileLayout={previewViewport === "mobile"}
                      />
                    ) : null}

                    {isContentGridTemplate ? (
                      <ContentGridSectionView
                        config={contentGridConfig}
                        previewMode
                        forceMobileLayout={previewViewport === "mobile"}
                      />
                    ) : null}

                    {isCustomHtmlTemplate ? (
                      previewHtml.trim() ? (
                        <DynamicSectionRenderer
                          embedded
                          sections={[
                            {
                              id: section.id,
                              name,
                              type: "custom_html",
                              position: section.position,
                              contentJson: {},
                              customHtmlSanitized: previewHtml,
                            },
                          ]}
                        />
                      ) : (
                        <div className="rounded-[14px] border border-dashed border-outline-variant bg-surface-low/60 p-6 text-center text-xs text-on-surface-variant">
                          Belum ada kode HTML. Tulis HTML di bawah atau gunakan{" "}
                          <strong>Generate Kode HTML</strong> dengan Gemini AI,
                          lalu klik <strong>Perbarui Pratinjau Aman</strong>.
                        </div>
                      )
                    ) : null}
                  </div>
                </SectionBackgroundWrapper>
              )}
            </div>
          </div>
        </Card>
      ) : null}

      <Card className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="ed-name" className="block text-xs font-semibold">
              Nama Section di CMS
            </label>
            <input
              id="ed-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <label className="flex w-full cursor-pointer items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-3.5 py-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-secondary"
              />
              <span>Tampilkan Section di Landing Page Publik</span>
            </label>
          </div>
        </div>

        {/* Pengaturan Background Section (seragam dengan Banner untuk ke-6 section lainnya) */}
        {hasSectionBgControl ? (
          <div className="border-t border-outline-variant/60 pt-4">
            <SectionBackgroundControl
              value={sectionBg}
              onChange={setSectionBg}
              onFeedback={setFeedback}
            />
          </div>
        ) : null}

        {/* Setelan Konten Lengkap Hero & Cover Utama (sys_hero) */}
        {isHero ? (
          <div className="space-y-5 border-t border-outline-variant/60 pt-4">
            <p className="text-xs text-on-surface-variant">
              Setiap perubahan di bawah langsung terlihat pada{" "}
              <strong>Pratinjau Realtime</strong> di atas. Landing Page publik
              tidak akan berubah sampai Anda menekan{" "}
              <strong>Terapkan</strong>.
            </p>

            {/* Judul & Sorotan */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-1 lg:col-span-6">
                <label className="block text-xs font-semibold">
                  Judul Utama Cover
                </label>
                <input
                  type="text"
                  value={heroConfig.title}
                  onChange={(e) =>
                    setHeroConfig((prev) => ({
                      ...prev,
                      title: e.target.value,
                    }))
                  }
                  placeholder="Bangun & Pelajari WebApp Nyata Bersama"
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
                />
              </div>

              <div className="space-y-1 lg:col-span-4">
                <label className="block text-xs font-semibold">
                  Teks Sorotan Biru (kosongkan = otomatis Nama Website)
                </label>
                <input
                  type="text"
                  value={heroConfig.highlightText ?? ""}
                  onChange={(e) =>
                    setHeroConfig((prev) => ({
                      ...prev,
                      highlightText: e.target.value,
                    }))
                  }
                  placeholder={heroContext?.siteName ?? "JawaDev"}
                  disabled={heroConfig.showHighlight === false}
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none disabled:opacity-50"
                />
              </div>

              <div className="flex items-end lg:col-span-2">
                <label className="flex w-full cursor-pointer items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={heroConfig.showHighlight !== false}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        showHighlight: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-secondary"
                  />
                  <span>Sorotan</span>
                </label>
              </div>
            </div>

            {/* Deskripsi */}
            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Deskripsi / Paragraf Cover
              </label>
              <textarea
                rows={3}
                value={heroConfig.subtitle}
                onChange={(e) =>
                  setHeroConfig((prev) => ({
                    ...prev,
                    subtitle: e.target.value,
                  }))
                }
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>

            {/* Foto Cover */}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <label className="block text-xs font-semibold">
                  Foto Cover (URL atau Unggah JPG/PNG/WebP maks 2 MB — kosongkan
                  jika tanpa foto)
                </label>
                <span className="font-code text-[11px] text-secondary">
                  Rekomendasi: 1080 × 1080 px (1:1)
                </span>
              </div>
              <div className="flex min-w-0 items-center gap-2">
                <input
                  type="text"
                  value={heroConfig.imageUrl ?? ""}
                  onChange={(e) =>
                    setHeroConfig((prev) => ({
                      ...prev,
                      imageUrl: e.target.value.trim() || null,
                    }))
                  }
                  placeholder="/images/brand/arya-hero.png"
                  className="min-w-0 flex-1 rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs focus:border-secondary focus:outline-none"
                />
                <label className="inline-flex shrink-0 cursor-pointer items-center rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface hover:border-secondary hover:text-secondary">
                  {uploadingHeroImg ? "Mengunggah..." : "Unggah"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploadingHeroImg}
                    onChange={(e) => void handleHeroImageUpload(e)}
                  />
                </label>
                {heroConfig.imageUrl ? (
                  <button
                    type="button"
                    title="Hapus / kosongkan foto cover"
                    aria-label="Hapus foto cover"
                    onClick={() =>
                      setHeroConfig((prev) => ({ ...prev, imageUrl: null }))
                    }
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card text-red-600 transition-colors hover:border-red-500/60 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M3 6h18" />
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                    </svg>
                  </button>
                ) : null}
              </div>
            </div>

            {/* Tombol CTA Utama & Sekunder */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-2.5 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-3.5">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-primary">
                  <input
                    type="checkbox"
                    checked={heroConfig.showPrimaryButton !== false}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        showPrimaryButton: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-secondary"
                  />
                  <span>Tombol Utama (Biru)</span>
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={heroConfig.primaryButtonLabel ?? ""}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        primaryButtonLabel: e.target.value,
                      }))
                    }
                    disabled={heroConfig.showPrimaryButton === false}
                    placeholder="Jelajahi Proyek"
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs focus:border-secondary focus:outline-none disabled:opacity-50"
                  />
                  <input
                    type="text"
                    value={heroConfig.primaryButtonUrl ?? ""}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        primaryButtonUrl: e.target.value,
                      }))
                    }
                    disabled={heroConfig.showPrimaryButton === false}
                    placeholder="/#proyek"
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-code text-xs focus:border-secondary focus:outline-none disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="space-y-2.5 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-3.5">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-primary">
                  <input
                    type="checkbox"
                    checked={heroConfig.showSecondaryButton !== false}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        showSecondaryButton: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-secondary"
                  />
                  <span>Tombol Sekunder (Outline)</span>
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={heroConfig.secondaryButtonLabel ?? ""}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        secondaryButtonLabel: e.target.value,
                      }))
                    }
                    disabled={heroConfig.showSecondaryButton === false}
                    placeholder="Baca Artikel"
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs focus:border-secondary focus:outline-none disabled:opacity-50"
                  />
                  <input
                    type="text"
                    value={heroConfig.secondaryButtonUrl ?? ""}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        secondaryButtonUrl: e.target.value,
                      }))
                    }
                    disabled={heroConfig.showSecondaryButton === false}
                    placeholder="/#artikel"
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-code text-xs focus:border-secondary focus:outline-none disabled:opacity-50"
                  />
                </div>
              </div>
            </div>

            {/* Metrik Statistik */}
            <div className="space-y-3 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-primary">
                  <input
                    type="checkbox"
                    checked={heroConfig.showMetrics !== false}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        showMetrics: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-secondary"
                  />
                  <span>Tampilkan Metrik Statistik Bawah Cover</span>
                </label>
                <span className="text-[11px] text-on-surface-variant">
                  Metrik 1/2 kosong = otomatis jumlah Proyek &amp; Artikel ·
                  Metrik 4 kosong = tidak tampil
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <p className="font-code text-[11px] font-semibold text-on-surface-variant">
                    Metrik 1
                  </p>
                  <input
                    type="text"
                    value={heroConfig.metric1Value ?? ""}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        metric1Value: e.target.value,
                      }))
                    }
                    disabled={heroConfig.showMetrics === false}
                    placeholder={`Otomatis (${heroContext?.totalProjects ?? 0})`}
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs disabled:opacity-50"
                  />
                  <input
                    type="text"
                    value={heroConfig.metric1Label ?? ""}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        metric1Label: e.target.value,
                      }))
                    }
                    disabled={heroConfig.showMetrics === false}
                    placeholder="Proyek WebApp"
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs disabled:opacity-50"
                  />
                </div>

                <div className="space-y-1.5">
                  <p className="font-code text-[11px] font-semibold text-on-surface-variant">
                    Metrik 2
                  </p>
                  <input
                    type="text"
                    value={heroConfig.metric2Value ?? ""}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        metric2Value: e.target.value,
                      }))
                    }
                    disabled={heroConfig.showMetrics === false}
                    placeholder={`Otomatis (${heroContext?.totalArticles ?? 0})`}
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs disabled:opacity-50"
                  />
                  <input
                    type="text"
                    value={heroConfig.metric2Label ?? ""}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        metric2Label: e.target.value,
                      }))
                    }
                    disabled={heroConfig.showMetrics === false}
                    placeholder="Artikel Panduan"
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs disabled:opacity-50"
                  />
                </div>

                <div className="space-y-1.5">
                  <p className="font-code text-[11px] font-semibold text-on-surface-variant">
                    Metrik 3 (Biru)
                  </p>
                  <input
                    type="text"
                    value={heroConfig.metric3Value ?? ""}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        metric3Value: e.target.value,
                      }))
                    }
                    disabled={heroConfig.showMetrics === false}
                    placeholder="100%"
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs disabled:opacity-50"
                  />
                  <input
                    type="text"
                    value={heroConfig.metric3Label ?? ""}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        metric3Label: e.target.value,
                      }))
                    }
                    disabled={heroConfig.showMetrics === false}
                    placeholder="Open-Source"
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs disabled:opacity-50"
                  />
                </div>

                <div className="space-y-1.5">
                  <p className="font-code text-[11px] font-semibold text-on-surface-variant">
                    Metrik 4 (Opsional)
                  </p>
                  <input
                    type="text"
                    value={heroConfig.metric4Value ?? ""}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        metric4Value: e.target.value,
                      }))
                    }
                    disabled={heroConfig.showMetrics === false}
                    placeholder="Kosong (tidak tampil)"
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs disabled:opacity-50"
                  />
                  <input
                    type="text"
                    value={heroConfig.metric4Label ?? ""}
                    onChange={(e) =>
                      setHeroConfig((prev) => ({
                        ...prev,
                        metric4Label: e.target.value,
                      }))
                    }
                    disabled={heroConfig.showMetrics === false}
                    placeholder="Label metrik 4..."
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs disabled:opacity-50"
                  />
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Setelan Konten Daftar Proyek WebApp Publik (sys_projects) */}
        {isProjects ? (
          <div className="space-y-4 border-t border-outline-variant/60 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-on-surface-variant">
                Setiap perubahan langsung terlihat pada{" "}
                <strong>Pratinjau Realtime</strong> di atas. Landing Page publik
                belum berubah sebelum Anda menekan <strong>Terapkan</strong>.
              </p>
              <Link
                href="/admin/projects"
                className="rounded-[8px] border border-secondary/40 bg-primary-container/40 px-3 py-1 text-xs font-semibold text-secondary hover:border-secondary"
              >
                Kelola Daftar Proyek →
              </Link>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Judul Section Proyek
              </label>
              <input
                type="text"
                value={projectsConfig.title}
                onChange={(e) =>
                  setProjectsConfig((prev) => ({
                    ...prev,
                    title: e.target.value,
                  }))
                }
                placeholder="Daftar Proyek WebApp Publik"
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Subjudul / Deskripsi Section Proyek
              </label>
              <textarea
                rows={2}
                value={projectsConfig.subtitle}
                onChange={(e) =>
                  setProjectsConfig((prev) => ({
                    ...prev,
                    subtitle: e.target.value,
                  }))
                }
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Jumlah Proyek Ditampilkan
                </label>
                <select
                  value={projectsConfig.maxItems}
                  onChange={(e) =>
                    setProjectsConfig((prev) => ({
                      ...prev,
                      maxItems: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
                >
                  <option value={3}>3 Proyek</option>
                  <option value={6}>6 Proyek (Default)</option>
                  <option value={9}>9 Proyek</option>
                  <option value={12}>12 Proyek</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Kolom Kartu (Desktop)
                </label>
                <select
                  value={projectsConfig.columnsDesktop}
                  onChange={(e) =>
                    setProjectsConfig((prev) => ({
                      ...prev,
                      columnsDesktop: Number(e.target.value) === 2 ? 2 : 3,
                    }))
                  }
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
                >
                  <option value={3}>3 Kolom (Default)</option>
                  <option value={2}>2 Kolom (Lebar)</option>
                </select>
              </div>

              <div className="flex items-end">
                <label className="flex w-full cursor-pointer items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={projectsConfig.showStatusTabs}
                    onChange={(e) =>
                      setProjectsConfig((prev) => ({
                        ...prev,
                        showStatusTabs: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-secondary"
                  />
                  <span>Tampilkan Tab Filter Status</span>
                </label>
              </div>
            </div>

            <div className="space-y-2.5 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-3.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-primary">
                <input
                  type="checkbox"
                  checked={projectsConfig.showViewAllButton}
                  onChange={(e) =>
                    setProjectsConfig((prev) => ({
                      ...prev,
                      showViewAllButton: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-secondary"
                />
                <span>Tampilkan Tombol &quot;Lihat Semua&quot; di Bawah Tengah</span>
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={projectsConfig.viewAllLabel}
                  onChange={(e) =>
                    setProjectsConfig((prev) => ({
                      ...prev,
                      viewAllLabel: e.target.value,
                    }))
                  }
                  disabled={!projectsConfig.showViewAllButton}
                  placeholder="Lihat Semua Proyek →"
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs focus:border-secondary focus:outline-none disabled:opacity-50"
                />
                <input
                  type="text"
                  value={projectsConfig.viewAllUrl}
                  onChange={(e) =>
                    setProjectsConfig((prev) => ({
                      ...prev,
                      viewAllUrl: e.target.value,
                    }))
                  }
                  disabled={!projectsConfig.showViewAllButton}
                  placeholder="/proyek"
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-code text-xs focus:border-secondary focus:outline-none disabled:opacity-50"
                />
              </div>
            </div>
          </div>
        ) : null}

        {/* Setelan Konten Blog & Artikel Teknologi (sys_articles) */}
        {isArticles ? (
          <div className="space-y-4 border-t border-outline-variant/60 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-on-surface-variant">
                Setiap perubahan langsung terlihat pada{" "}
                <strong>Pratinjau Realtime</strong> di atas. Landing Page publik
                belum berubah sebelum Anda menekan <strong>Terapkan</strong>.
              </p>
              <Link
                href="/admin/articles"
                className="rounded-[8px] border border-secondary/40 bg-primary-container/40 px-3 py-1 text-xs font-semibold text-secondary hover:border-secondary"
              >
                Kelola Blog &amp; Artikel →
              </Link>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Judul Section Artikel
              </label>
              <input
                type="text"
                value={articlesConfig.title}
                onChange={(e) =>
                  setArticlesConfig((prev) => ({
                    ...prev,
                    title: e.target.value,
                  }))
                }
                placeholder="Blog & Artikel Teknologi"
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Subjudul / Deskripsi Section Artikel
              </label>
              <textarea
                rows={2}
                value={articlesConfig.subtitle}
                onChange={(e) =>
                  setArticlesConfig((prev) => ({
                    ...prev,
                    subtitle: e.target.value,
                  }))
                }
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Jumlah Artikel Ditampilkan
                </label>
                <select
                  value={articlesConfig.maxItems}
                  onChange={(e) =>
                    setArticlesConfig((prev) => ({
                      ...prev,
                      maxItems: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
                >
                  <option value={3}>3 Artikel (Default)</option>
                  <option value={6}>6 Artikel</option>
                  <option value={9}>9 Artikel</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Kolom Kartu (Desktop)
                </label>
                <select
                  value={articlesConfig.columnsDesktop}
                  onChange={(e) =>
                    setArticlesConfig((prev) => ({
                      ...prev,
                      columnsDesktop: Number(e.target.value) === 2 ? 2 : 3,
                    }))
                  }
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
                >
                  <option value={3}>3 Kolom (Default)</option>
                  <option value={2}>2 Kolom (Lebar)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2.5 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-3.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-primary">
                <input
                  type="checkbox"
                  checked={articlesConfig.showViewAllButton}
                  onChange={(e) =>
                    setArticlesConfig((prev) => ({
                      ...prev,
                      showViewAllButton: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-secondary"
                />
                <span>
                  Tampilkan Tombol &quot;Lihat Semua&quot; di Bawah Tengah
                </span>
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={articlesConfig.viewAllLabel}
                  onChange={(e) =>
                    setArticlesConfig((prev) => ({
                      ...prev,
                      viewAllLabel: e.target.value,
                    }))
                  }
                  disabled={!articlesConfig.showViewAllButton}
                  placeholder="Lihat Semua Artikel →"
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs focus:border-secondary focus:outline-none disabled:opacity-50"
                />
                <input
                  type="text"
                  value={articlesConfig.viewAllUrl}
                  onChange={(e) =>
                    setArticlesConfig((prev) => ({
                      ...prev,
                      viewAllUrl: e.target.value,
                    }))
                  }
                  disabled={!articlesConfig.showViewAllButton}
                  placeholder="/blog"
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-code text-xs focus:border-secondary focus:outline-none disabled:opacity-50"
                />
              </div>
            </div>
          </div>
        ) : null}

        {/* Setelan Konten Teknologi, Framework & AI (sys_tech) */}
        {isTech ? (
          <div className="space-y-4 border-t border-outline-variant/60 pt-4">
            <p className="text-xs text-on-surface-variant">
              Setiap perubahan langsung terlihat pada{" "}
              <strong>Pratinjau Realtime</strong> di atas. Landing Page publik
              belum berubah sebelum Anda menekan <strong>Terapkan</strong>.
            </p>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Judul Section Teknologi
              </label>
              <input
                type="text"
                value={techConfig.title}
                onChange={(e) =>
                  setTechConfig((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="Teknologi, Framework & AI"
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Subjudul / Deskripsi Section Teknologi
              </label>
              <textarea
                rows={2}
                value={techConfig.subtitle}
                onChange={(e) =>
                  setTechConfig((prev) => ({
                    ...prev,
                    subtitle: e.target.value,
                  }))
                }
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-3.5 py-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={techConfig.autoPlay}
                  onChange={(e) =>
                    setTechConfig((prev) => ({
                      ...prev,
                      autoPlay: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-secondary"
                />
                <span>Aktifkan Auto-Slide Carousel</span>
              </label>

              <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-3.5 py-1.5">
                <label className="text-xs font-semibold text-on-surface-variant">
                  Durasi Slide (detik):
                </label>
                <input
                  type="number"
                  min={2}
                  max={15}
                  value={techConfig.autoPlaySeconds}
                  disabled={!techConfig.autoPlay}
                  onChange={(e) =>
                    setTechConfig((prev) => ({
                      ...prev,
                      autoPlaySeconds: Math.max(
                        2,
                        Math.min(15, Number(e.target.value) || 5)
                      ),
                    }))
                  }
                  className="w-20 rounded-[8px] border border-outline-variant bg-surface-card px-2 py-1 font-code text-xs disabled:opacity-50"
                />
              </div>
            </div>

            {/* Daftar Kartu Teknologi */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-primary">
                  Daftar Kartu Teknologi ({techConfig.items.length})
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setTechConfig((prev) => ({
                      ...prev,
                      items: [
                        ...prev.items,
                        {
                          name: "Teknologi Baru",
                          desc: "Deskripsi singkat peran teknologi ini.",
                          iconKey: "code",
                        },
                      ],
                    }))
                  }
                  className="rounded-[8px] border border-secondary/50 bg-primary-container/40 px-3 py-1 text-xs font-semibold text-secondary hover:border-secondary"
                >
                  + Tambah Kartu Teknologi
                </button>
              </div>

              <div className="space-y-2">
                {techConfig.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-[12px] border border-outline-variant/80 bg-surface-low/60 p-3 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="flex items-center gap-1.5 sm:col-span-4">
                      <button
                        type="button"
                        onClick={() => setIconPickerIdx(idx)}
                        className="flex min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-2 py-1.5 text-left transition-colors hover:border-secondary"
                      >
                        <TechIconBadge
                          iconKey={item.iconKey}
                          iconUrl={item.iconUrl}
                          iconColor={item.iconColor}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[11px] font-semibold text-primary">
                            Pilih Ikon
                          </p>
                          <p className="truncate font-code text-[10px] text-on-surface-variant">
                            {item.iconUrl
                              ? item.iconUrl.startsWith(
                                  "https://cdn.simpleicons.org/"
                                )
                                ? "CDN SVG"
                                : "Upload / URL"
                              : item.iconKey}
                          </p>
                        </div>
                      </button>
                      <div className="flex shrink-0 items-center gap-1 rounded-[10px] border border-outline-variant bg-surface-card px-1.5 py-1">
                        <input
                          type="color"
                          value={
                            /^#[0-9a-fA-F]{6}$/.test(item.iconColor ?? "")
                              ? item.iconColor
                              : "#2563EB"
                          }
                          onChange={(e) => {
                            const nextColor = e.target.value.toUpperCase();
                            setTechConfig((prev) => ({
                              ...prev,
                              items: prev.items.map((it, i) =>
                                i === idx
                                  ? { ...it, iconColor: nextColor }
                                  : it
                              ),
                            }));
                          }}
                          title="Pilih warna ikon"
                          className="h-7 w-7 cursor-pointer rounded-[6px] border-0 bg-transparent p-0"
                        />
                        <input
                          type="text"
                          value={item.iconColor ?? ""}
                          onChange={(e) => {
                            const nextColor = e.target.value;
                            setTechConfig((prev) => ({
                              ...prev,
                              items: prev.items.map((it, i) =>
                                i === idx
                                  ? {
                                      ...it,
                                      iconColor: nextColor.trim() || undefined,
                                    }
                                  : it
                              ),
                            }));
                          }}
                          placeholder="#HEX"
                          maxLength={7}
                          className="w-[66px] bg-transparent font-code text-[11px] uppercase focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => {
                          const nextName = e.target.value;
                          setTechConfig((prev) => ({
                            ...prev,
                            items: prev.items.map((it, i) =>
                              i === idx ? { ...it, name: nextName } : it
                            ),
                          }));
                        }}
                        placeholder="Nama Teknologi"
                        className="w-full rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        value={item.desc}
                        onChange={(e) => {
                          const nextDesc = e.target.value;
                          setTechConfig((prev) => ({
                            ...prev,
                            items: prev.items.map((it, i) =>
                              i === idx ? { ...it, desc: nextDesc } : it
                            ),
                          }));
                        }}
                        placeholder="Deskripsi singkat..."
                        className="w-full rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-1 sm:col-span-2">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setTechConfig((prev) => {
                            const next = [...prev.items];
                            const [moved] = next.splice(idx, 1);
                            next.splice(idx - 1, 0, moved);
                            return { ...prev, items: next };
                          })
                        }
                        title="Geser ke atas"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-card text-xs hover:border-secondary disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === techConfig.items.length - 1}
                        onClick={() =>
                          setTechConfig((prev) => {
                            const next = [...prev.items];
                            const [moved] = next.splice(idx, 1);
                            next.splice(idx + 1, 0, moved);
                            return { ...prev, items: next };
                          })
                        }
                        title="Geser ke bawah"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-card text-xs hover:border-secondary disabled:opacity-30"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        disabled={techConfig.items.length <= 1}
                        onClick={() =>
                          setTechConfig((prev) => ({
                            ...prev,
                            items: prev.items.filter((_, i) => i !== idx),
                          }))
                        }
                        title="Hapus kartu"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-card text-xs text-red-600 hover:border-red-500/60 disabled:opacity-30 dark:text-red-400"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* Setelan Konten Partnership & Kolaborasi (sys_partners) */}
        {isPartners ? (
          <div className="space-y-4 border-t border-outline-variant/60 pt-4">
            <p className="text-xs text-on-surface-variant">
              Setiap perubahan langsung terlihat pada{" "}
              <strong>Pratinjau Realtime</strong> di atas. Landing Page publik
              belum berubah sebelum Anda menekan <strong>Terapkan</strong>.
            </p>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Judul Section Partnership &amp; Kolaborasi
              </label>
              <input
                type="text"
                value={partnersConfig.title}
                onChange={(e) =>
                  setPartnersConfig((prev) => ({
                    ...prev,
                    title: e.target.value,
                  }))
                }
                placeholder="Partnership & Kolaborasi"
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Subjudul / Deskripsi Section
              </label>
              <textarea
                rows={2}
                value={partnersConfig.subtitle}
                onChange={(e) =>
                  setPartnersConfig((prev) => ({
                    ...prev,
                    subtitle: e.target.value,
                  }))
                }
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Jumlah Baris Marquee Logo
                </label>
                <select
                  value={partnersConfig.marqueeRows}
                  onChange={(e) =>
                    setPartnersConfig((prev) => ({
                      ...prev,
                      marqueeRows: Number(e.target.value) === 1 ? 1 : 2,
                    }))
                  }
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
                >
                  <option value={2}>2 Baris Berlawanan Arah (Default)</option>
                  <option value={1}>1 Baris Tunggal</option>
                </select>
              </div>

              <div className="space-y-2 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-primary">
                  <input
                    type="checkbox"
                    checked={partnersConfig.showCtaButton}
                    onChange={(e) =>
                      setPartnersConfig((prev) => ({
                        ...prev,
                        showCtaButton: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-secondary"
                  />
                  <span>Tampilkan Tombol CTA Bawah</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={partnersConfig.ctaLabel}
                    onChange={(e) =>
                      setPartnersConfig((prev) => ({
                        ...prev,
                        ctaLabel: e.target.value,
                      }))
                    }
                    disabled={!partnersConfig.showCtaButton}
                    placeholder="Ajukan Kolaborasi"
                    className="w-full rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs disabled:opacity-50"
                  />
                  <input
                    type="text"
                    value={partnersConfig.ctaUrl}
                    onChange={(e) =>
                      setPartnersConfig((prev) => ({
                        ...prev,
                        ctaUrl: e.target.value,
                      }))
                    }
                    disabled={!partnersConfig.showCtaButton}
                    placeholder="/#kontak"
                    className="w-full rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1.5 font-code text-xs disabled:opacity-50"
                  />
                </div>
              </div>
            </div>

            {/* Daftar Logo Partner */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-primary">
                  Daftar Logo Partner ({partnersConfig.items.length})
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setPartnersConfig((prev) => ({
                      ...prev,
                      items: [
                        ...prev.items,
                        {
                          name: "Partner Baru",
                          iconKey: "globe",
                        },
                      ],
                    }))
                  }
                  className="rounded-[8px] border border-secondary/50 bg-primary-container/40 px-3 py-1 text-xs font-semibold text-secondary hover:border-secondary"
                >
                  + Tambah Logo Partner
                </button>
              </div>

              <div className="space-y-2">
                {partnersConfig.items.map((item, idx) => {
                  const effectiveColor = getPartnerEffectiveColor(item, idx);
                  return (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-[12px] border border-outline-variant/80 bg-surface-low/60 p-3 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="flex items-center gap-1.5 sm:col-span-4">
                      <button
                        type="button"
                        onClick={() => setPartnerIconPickerIdx(idx)}
                        className="flex min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-2 py-1.5 text-left transition-colors hover:border-secondary"
                      >
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant/70 bg-surface-low">
                          <PartnerLogoIcon item={item} index={idx} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[11px] font-semibold text-primary">
                            Pilih Logo
                          </p>
                          <p className="truncate font-code text-[10px] text-on-surface-variant">
                            {item.iconUrl
                              ? item.iconUrl.startsWith(
                                  "https://cdn.simpleicons.org/"
                                )
                                ? "CDN SVG"
                                : "Upload / URL"
                              : item.iconKey}
                          </p>
                        </div>
                      </button>
                      <div className="flex shrink-0 items-center gap-1 rounded-[10px] border border-outline-variant bg-surface-card px-1.5 py-1">
                        <input
                          type="color"
                          value={effectiveColor}
                          onChange={(e) => {
                            const nextColor = e.target.value.toUpperCase();
                            setPartnersConfig((prev) => ({
                              ...prev,
                              items: prev.items.map((it, i) =>
                                i === idx
                                  ? { ...it, iconColor: nextColor }
                                  : it
                              ),
                            }));
                          }}
                          title="Pilih warna ikon"
                          className="h-7 w-7 cursor-pointer rounded-[6px] border-0 bg-transparent p-0"
                        />
                        <input
                          type="text"
                          value={item.iconColor ?? effectiveColor}
                          onChange={(e) => {
                            const nextColor = e.target.value;
                            setPartnersConfig((prev) => ({
                              ...prev,
                              items: prev.items.map((it, i) =>
                                i === idx
                                  ? {
                                      ...it,
                                      iconColor: nextColor.trim() || undefined,
                                    }
                                  : it
                              ),
                            }));
                          }}
                          placeholder="#HEX"
                          maxLength={7}
                          className="w-[66px] bg-transparent font-code text-[11px] uppercase focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => {
                          const nextName = e.target.value;
                          setPartnersConfig((prev) => ({
                            ...prev,
                            items: prev.items.map((it, i) =>
                              i === idx ? { ...it, name: nextName } : it
                            ),
                          }));
                        }}
                        placeholder="Nama Partner"
                        className="w-full rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs font-semibold"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        value={item.url ?? ""}
                        onChange={(e) => {
                          const nextUrl = e.target.value;
                          setPartnersConfig((prev) => ({
                            ...prev,
                            items: prev.items.map((it, i) =>
                              i === idx ? { ...it, url: nextUrl } : it
                            ),
                          }));
                        }}
                        placeholder="URL Website Partner (opsional)"
                        className="w-full rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1.5 font-code text-xs"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-1 sm:col-span-2">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setPartnersConfig((prev) => {
                            const next = [...prev.items];
                            const [moved] = next.splice(idx, 1);
                            next.splice(idx - 1, 0, moved);
                            return { ...prev, items: next };
                          })
                        }
                        title="Geser ke atas"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-card text-xs hover:border-secondary disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === partnersConfig.items.length - 1}
                        onClick={() =>
                          setPartnersConfig((prev) => {
                            const next = [...prev.items];
                            const [moved] = next.splice(idx, 1);
                            next.splice(idx + 1, 0, moved);
                            return { ...prev, items: next };
                          })
                        }
                        title="Geser ke bawah"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-card text-xs hover:border-secondary disabled:opacity-30"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        disabled={partnersConfig.items.length <= 1}
                        onClick={() =>
                          setPartnersConfig((prev) => ({
                            ...prev,
                            items: prev.items.filter((_, i) => i !== idx),
                          }))
                        }
                        title="Hapus partner"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-card text-xs text-red-600 hover:border-red-500/60 disabled:opacity-30 dark:text-red-400"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {/* Setelan Lengkap Banner CTA Deploy Gratis (sys_cta_banner) */}
        {isCtaBanner ? (
          <div className="space-y-5 border-t border-outline-variant/60 pt-4">
            <p className="text-xs text-on-surface-variant">
              Setiap perubahan langsung terlihat pada{" "}
              <strong>Pratinjau Realtime</strong> di atas. Landing Page publik
              belum berubah sebelum Anda menekan <strong>Terapkan</strong>.
            </p>

            {/* 1. Background Banner (Warna Solid / Gambar) */}
            <div className="space-y-3 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-primary">
                  Background Banner
                </p>
                <div className="flex items-center gap-1 rounded-[9px] border border-outline-variant bg-surface-card p-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCtaBannerConfig((prev) => ({
                        ...prev,
                        backgroundType: "color",
                      }))
                    }
                    className={`rounded-[7px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      ctaBannerConfig.backgroundType === "color"
                        ? "bg-primary text-on-primary"
                        : "text-on-surface-variant hover:text-primary"
                    }`}
                  >
                    Warna Solid
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCtaBannerConfig((prev) => ({
                        ...prev,
                        backgroundType: "image",
                      }))
                    }
                    className={`rounded-[7px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      ctaBannerConfig.backgroundType === "image"
                        ? "bg-primary text-on-primary"
                        : "text-on-surface-variant hover:text-primary"
                    }`}
                  >
                    Gambar Background
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">
                    Warna Background (Hex)
                  </label>
                  <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-2.5 py-1.5">
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(ctaBannerConfig.backgroundColor)
                          ? ctaBannerConfig.backgroundColor
                          : "#0F254A"
                      }
                      onChange={(e) =>
                        setCtaBannerConfig((prev) => ({
                          ...prev,
                          backgroundColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-7 w-7 cursor-pointer rounded-[6px] border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={ctaBannerConfig.backgroundColor}
                      onChange={(e) =>
                        setCtaBannerConfig((prev) => ({
                          ...prev,
                          backgroundColor: e.target.value,
                        }))
                      }
                      maxLength={7}
                      placeholder="#0F254A"
                      className="min-w-0 flex-1 bg-transparent font-code text-xs uppercase focus:outline-none"
                    />
                  </div>
                </div>

                {ctaBannerConfig.backgroundType === "image" ? (
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold">
                      Overlay Gelap Gambar ({ctaBannerConfig.overlayOpacity}%)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={85}
                      value={ctaBannerConfig.overlayOpacity}
                      onChange={(e) =>
                        setCtaBannerConfig((prev) => ({
                          ...prev,
                          overlayOpacity: Number(e.target.value),
                        }))
                      }
                      className="mt-2 w-full accent-secondary"
                    />
                  </div>
                ) : null}
              </div>

              {ctaBannerConfig.backgroundType === "image" ? (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <label className="block text-xs font-semibold">
                      Gambar Background (URL atau Unggah JPG/PNG/WebP maks 2 MB)
                    </label>
                    <span className="font-code text-[11px] text-secondary">
                      Rekomendasi: 1920 × 480 px (4:1)
                    </span>
                  </div>
                  <div className="flex min-w-0 items-center gap-2">
                    <input
                      type="text"
                      value={ctaBannerConfig.backgroundImageUrl}
                      onChange={(e) =>
                        setCtaBannerConfig((prev) => ({
                          ...prev,
                          backgroundImageUrl: e.target.value,
                        }))
                      }
                      placeholder="/uploads/... atau https://..."
                      className="min-w-0 flex-1 rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 font-code text-xs focus:border-secondary focus:outline-none"
                    />
                    <label className="inline-flex shrink-0 cursor-pointer items-center rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface hover:border-secondary hover:text-secondary">
                      {uploadingBannerBg ? "Mengunggah..." : "Unggah"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={uploadingBannerBg}
                        onChange={(e) => void handleBannerBgUpload(e)}
                      />
                    </label>
                    {ctaBannerConfig.backgroundImageUrl ? (
                      <button
                        type="button"
                        title="Hapus gambar background"
                        aria-label="Hapus gambar background"
                        onClick={() =>
                          setCtaBannerConfig((prev) => ({
                            ...prev,
                            backgroundImageUrl: "",
                          }))
                        }
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card text-red-600 hover:border-red-500/60 dark:text-red-400"
                      >
                        ✕
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>

            {/* 2. Judul Banner (Teks, Warna, Font, Size) */}
            <div className="space-y-3 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-4">
              <p className="text-xs font-bold text-primary">
                Judul Banner (Teks, Warna, Font &amp; Ukuran)
              </p>
              <input
                type="text"
                value={ctaBannerConfig.title}
                onChange={(e) =>
                  setCtaBannerConfig((prev) => ({
                    ...prev,
                    title: e.target.value,
                  }))
                }
                placeholder="Dibangun Terbuka untuk Dipelajari & Siap Deploy Gratis"
                className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Warna Teks Judul
                  </label>
                  <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-2 py-1">
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(ctaBannerConfig.titleColor)
                          ? ctaBannerConfig.titleColor
                          : "#FFFFFF"
                      }
                      onChange={(e) =>
                        setCtaBannerConfig((prev) => ({
                          ...prev,
                          titleColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded-[5px] border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={ctaBannerConfig.titleColor}
                      onChange={(e) =>
                        setCtaBannerConfig((prev) => ({
                          ...prev,
                          titleColor: e.target.value,
                        }))
                      }
                      maxLength={7}
                      className="min-w-0 flex-1 bg-transparent font-code text-xs uppercase focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Jenis Font Judul
                  </label>
                  <select
                    value={ctaBannerConfig.titleFont}
                    onChange={(e) =>
                      setCtaBannerConfig((prev) => ({
                        ...prev,
                        titleFont: e.target.value as BannerFontFamily,
                      }))
                    }
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs"
                  >
                    <option value="heading">Plus Jakarta Sans (Heading)</option>
                    <option value="sans">Inter (Sans)</option>
                    <option value="code">JetBrains Mono (Code)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Ukuran Font Judul
                  </label>
                  <select
                    value={ctaBannerConfig.titleSize}
                    onChange={(e) =>
                      setCtaBannerConfig((prev) => ({
                        ...prev,
                        titleSize: e.target.value as BannerTitleSize,
                      }))
                    }
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs"
                  >
                    <option value="sm">Kecil (18–20px)</option>
                    <option value="md">Sedang (20–24px)</option>
                    <option value="lg">Besar (24–30px · Default)</option>
                    <option value="xl">Sangat Besar (30–36px)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 3. Deskripsi Banner (Teks, Warna, Font, Size) */}
            <div className="space-y-3 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-4">
              <p className="text-xs font-bold text-primary">
                Deskripsi Banner (Teks, Warna, Font &amp; Ukuran)
              </p>
              <textarea
                rows={2}
                value={ctaBannerConfig.subtitle}
                onChange={(e) =>
                  setCtaBannerConfig((prev) => ({
                    ...prev,
                    subtitle: e.target.value,
                  }))
                }
                className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Warna Teks Deskripsi
                  </label>
                  <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-2 py-1">
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(ctaBannerConfig.subtitleColor)
                          ? ctaBannerConfig.subtitleColor
                          : "#DBEAFE"
                      }
                      onChange={(e) =>
                        setCtaBannerConfig((prev) => ({
                          ...prev,
                          subtitleColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded-[5px] border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={ctaBannerConfig.subtitleColor}
                      onChange={(e) =>
                        setCtaBannerConfig((prev) => ({
                          ...prev,
                          subtitleColor: e.target.value,
                        }))
                      }
                      maxLength={7}
                      className="min-w-0 flex-1 bg-transparent font-code text-xs uppercase focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Jenis Font Deskripsi
                  </label>
                  <select
                    value={ctaBannerConfig.subtitleFont}
                    onChange={(e) =>
                      setCtaBannerConfig((prev) => ({
                        ...prev,
                        subtitleFont: e.target.value as BannerFontFamily,
                      }))
                    }
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs"
                  >
                    <option value="sans">Inter (Sans · Default)</option>
                    <option value="heading">Plus Jakarta Sans (Heading)</option>
                    <option value="code">JetBrains Mono (Code)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Ukuran Font Deskripsi
                  </label>
                  <select
                    value={ctaBannerConfig.subtitleSize}
                    onChange={(e) =>
                      setCtaBannerConfig((prev) => ({
                        ...prev,
                        subtitleSize: e.target.value as BannerSubtitleSize,
                      }))
                    }
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs"
                  >
                    <option value="xs">Kecil (12px)</option>
                    <option value="sm">Normal (14px · Default)</option>
                    <option value="md">Sedang (16px)</option>
                    <option value="lg">Besar (18px)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 4. Tombol CTA (Tampil, Label, URL, Warna Background & Teks) */}
            <div className="space-y-3 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-4">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-primary">
                <input
                  type="checkbox"
                  checked={ctaBannerConfig.showButton}
                  onChange={(e) =>
                    setCtaBannerConfig((prev) => ({
                      ...prev,
                      showButton: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-secondary"
                />
                <span>Tampilkan Tombol CTA</span>
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Label Tombol
                  </label>
                  <input
                    type="text"
                    value={ctaBannerConfig.buttonLabel}
                    disabled={!ctaBannerConfig.showButton}
                    onChange={(e) =>
                      setCtaBannerConfig((prev) => ({
                        ...prev,
                        buttonLabel: e.target.value,
                      }))
                    }
                    placeholder="Pilih Proyek Pertama"
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs disabled:opacity-50"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    URL Tombol
                  </label>
                  <input
                    type="text"
                    value={ctaBannerConfig.buttonUrl}
                    disabled={!ctaBannerConfig.showButton}
                    onChange={(e) =>
                      setCtaBannerConfig((prev) => ({
                        ...prev,
                        buttonUrl: e.target.value,
                      }))
                    }
                    placeholder="/proyek"
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 font-code text-xs disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Warna Background Tombol
                  </label>
                  <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-2 py-1">
                    <input
                      type="color"
                      disabled={!ctaBannerConfig.showButton}
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(ctaBannerConfig.buttonBgColor)
                          ? ctaBannerConfig.buttonBgColor
                          : "#FFFFFF"
                      }
                      onChange={(e) =>
                        setCtaBannerConfig((prev) => ({
                          ...prev,
                          buttonBgColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded-[5px] border-0 bg-transparent p-0 disabled:opacity-50"
                    />
                    <input
                      type="text"
                      disabled={!ctaBannerConfig.showButton}
                      value={ctaBannerConfig.buttonBgColor}
                      onChange={(e) =>
                        setCtaBannerConfig((prev) => ({
                          ...prev,
                          buttonBgColor: e.target.value,
                        }))
                      }
                      maxLength={7}
                      className="min-w-0 flex-1 bg-transparent font-code text-xs uppercase focus:outline-none disabled:opacity-50"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Warna Teks Tombol
                  </label>
                  <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-2 py-1">
                    <input
                      type="color"
                      disabled={!ctaBannerConfig.showButton}
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(ctaBannerConfig.buttonTextColor)
                          ? ctaBannerConfig.buttonTextColor
                          : "#0F254A"
                      }
                      onChange={(e) =>
                        setCtaBannerConfig((prev) => ({
                          ...prev,
                          buttonTextColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded-[5px] border-0 bg-transparent p-0 disabled:opacity-50"
                    />
                    <input
                      type="text"
                      disabled={!ctaBannerConfig.showButton}
                      value={ctaBannerConfig.buttonTextColor}
                      onChange={(e) =>
                        setCtaBannerConfig((prev) => ({
                          ...prev,
                          buttonTextColor: e.target.value,
                        }))
                      }
                      maxLength={7}
                      className="min-w-0 flex-1 bg-transparent font-code text-xs uppercase focus:outline-none disabled:opacity-50"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Setelan Konten & 12 Link Kontak & Sosial Media (sys_contact) */}
        {isContact ? (
          <div className="space-y-5 border-t border-outline-variant/60 pt-4">
            <p className="text-xs text-on-surface-variant">
              Atur judul, model tampilan, serta seluruh tautan sosial media &amp;
              kontak langsung di sini. Perubahan langsung terlihat pada{" "}
              <strong>Pratinjau Realtime</strong> di atas dan baru diterapkan ke
              Landing Page publik setelah Anda menekan <strong>Terapkan</strong>.
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Judul Section Kontak
                </label>
                <input
                  type="text"
                  value={contactConfig.title}
                  onChange={(e) =>
                    setContactConfig((prev) => ({
                      ...prev,
                      title: e.target.value,
                    }))
                  }
                  placeholder="Kontak & Sosial Media"
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Model Tampilan Kontak &amp; Sosial Media
                </label>
                <select
                  value={contactConfig.displayMode}
                  onChange={(e) =>
                    setContactConfig((prev) => ({
                      ...prev,
                      displayMode: e.target.value as ContactDisplayMode,
                    }))
                  }
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
                >
                  <option value="card">1. Kartu Lengkap (Saat Ini)</option>
                  <option value="logo_only">2. Hanya Logo Saja</option>
                  <option value="logo_username">
                    3. Logo &amp; Nama Username
                  </option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Subjudul / Deskripsi Section Kontak
              </label>
              <textarea
                rows={2}
                value={contactConfig.subtitle}
                onChange={(e) =>
                  setContactConfig((prev) => ({
                    ...prev,
                    subtitle: e.target.value,
                  }))
                }
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>

            {contactConfig.displayMode === "card" ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">
                    Kolom Kartu (Desktop)
                  </label>
                  <select
                    value={contactConfig.columnsDesktop}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setContactConfig((prev) => ({
                        ...prev,
                        columnsDesktop: v === 3 ? 3 : v === 4 ? 4 : 5,
                      }));
                    }}
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
                  >
                    <option value={5}>5 Kolom (Default)</option>
                    <option value={4}>4 Kolom</option>
                    <option value={3}>3 Kolom (Lebar)</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <label className="flex w-full cursor-pointer items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={contactConfig.showIcons}
                      onChange={(e) =>
                        setContactConfig((prev) => ({
                          ...prev,
                          showIcons: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-secondary"
                    />
                    <span>Tampilkan Ikon Kanal</span>
                  </label>
                </div>

                <div className="flex items-end">
                  <label className="flex w-full cursor-pointer items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={contactConfig.showSubtitle}
                      onChange={(e) =>
                        setContactConfig((prev) => ({
                          ...prev,
                          showSubtitle: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-secondary"
                    />
                    <span>Tampilkan Keterangan Tautan</span>
                  </label>
                </div>
              </div>
            ) : null}

            {/* 12 Kanal Sosial Media & Kontak Resmi */}
            <div className="space-y-3 border-t border-outline-variant/60 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-primary">
                  Tautan Sosial Media &amp; Kanal Resmi (12 Kanal)
                </p>
                <span className="text-[11px] text-on-surface-variant">
                  Tautan yang kosong otomatis tidak tampil di Landing Page
                  publik.
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {SOCIAL_CHANNEL_FIELDS.map((field) => (
                  <div key={field.key} className="space-y-1">
                    <label className="block text-[11px] font-semibold text-on-surface-variant">
                      {field.label}
                    </label>
                    <div className="flex items-center overflow-hidden rounded-[10px] border border-outline-variant bg-surface-card focus-within:border-secondary">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center border-r border-outline-variant/70 bg-surface-low text-on-surface-variant">
                        <SocialBrandLogo fieldKey={field.key} />
                      </span>
                      <input
                        type={field.type ?? "url"}
                        value={contactSocialLinks[field.key]}
                        onChange={(e) =>
                          setContactSocialLinks((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        placeholder={field.placeholder}
                        className="h-9 min-w-0 flex-1 border-0 bg-transparent px-2.5 font-code text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* Pengaturan Navbar Utama (sys_navbar) */}
        {isNavbar ? (
          <div className="space-y-5 border-t border-outline-variant/60 pt-4">
            <p className="text-xs text-on-surface-variant">
              Atur tampilan header &amp; navigasi publik (berlaku di desktop dan
              menu mobile). Setiap perubahan langsung terlihat pada{" "}
              <strong>Pratinjau Realtime</strong> di atas dan baru diterapkan ke
              website publik setelah Anda menekan <strong>Terapkan</strong>.
              Nama website &amp; logo mengikuti{" "}
              <Link
                href="/admin/settings"
                className="font-semibold text-secondary hover:underline"
              >
                Pengaturan Situs
              </Link>
              .
            </p>

            {/* Warna Background & Teks Navbar */}
            <div className="space-y-3 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-primary">
                  Warna Background &amp; Teks Navbar
                </p>
                <div className="flex items-center gap-1 rounded-[9px] border border-outline-variant bg-surface-card p-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setNavbarConfig((prev) => ({
                        ...prev,
                        bgType: "default",
                      }))
                    }
                    className={`rounded-[7px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      navbarConfig.bgType === "default"
                        ? "bg-primary text-on-primary"
                        : "text-on-surface-variant hover:text-primary"
                    }`}
                  >
                    Default Tema
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setNavbarConfig((prev) => ({
                        ...prev,
                        bgType: "color",
                      }))
                    }
                    className={`rounded-[7px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      navbarConfig.bgType === "color"
                        ? "bg-primary text-on-primary"
                        : "text-on-surface-variant hover:text-primary"
                    }`}
                  >
                    Warna Solid
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Warna Background Navbar
                  </label>
                  <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-2 py-1">
                    <input
                      type="color"
                      disabled={navbarConfig.bgType !== "color"}
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(navbarConfig.bgColor)
                          ? navbarConfig.bgColor
                          : "#FFFFFF"
                      }
                      onChange={(e) =>
                        setNavbarConfig((prev) => ({
                          ...prev,
                          bgColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded-[5px] border-0 bg-transparent p-0 disabled:opacity-40"
                    />
                    <input
                      type="text"
                      disabled={navbarConfig.bgType !== "color"}
                      value={navbarConfig.bgColor}
                      onChange={(e) =>
                        setNavbarConfig((prev) => ({
                          ...prev,
                          bgColor: e.target.value,
                        }))
                      }
                      maxLength={7}
                      placeholder="#FFFFFF"
                      className="min-w-0 flex-1 bg-transparent font-code text-xs uppercase focus:outline-none disabled:opacity-40"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Warna Teks &amp; Menu (kosong = otomatis tema)
                  </label>
                  <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-2 py-1">
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(navbarConfig.textColor)
                          ? navbarConfig.textColor
                          : "#0F254A"
                      }
                      onChange={(e) =>
                        setNavbarConfig((prev) => ({
                          ...prev,
                          textColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded-[5px] border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={navbarConfig.textColor}
                      onChange={(e) =>
                        setNavbarConfig((prev) => ({
                          ...prev,
                          textColor: e.target.value,
                        }))
                      }
                      maxLength={7}
                      placeholder="Otomatis"
                      className="min-w-0 flex-1 bg-transparent font-code text-xs uppercase focus:outline-none"
                    />
                    {navbarConfig.textColor ? (
                      <button
                        type="button"
                        onClick={() =>
                          setNavbarConfig((prev) => ({
                            ...prev,
                            textColor: "",
                          }))
                        }
                        className="text-[11px] font-semibold text-on-surface-variant hover:text-primary"
                      >
                        Reset
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            {/* Tagline & Tombol Kanan */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Tagline Bawah Logo
                </label>
                <input
                  type="text"
                  value={navbarConfig.subtitle}
                  onChange={(e) =>
                    setNavbarConfig((prev) => ({
                      ...prev,
                      subtitle: e.target.value,
                    }))
                  }
                  placeholder="open-source lab"
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Label Tombol GitHub (Desktop)
                </label>
                <input
                  type="text"
                  value={navbarConfig.githubLabel}
                  disabled={!navbarConfig.showGithubButton}
                  onChange={(e) =>
                    setNavbarConfig((prev) => ({
                      ...prev,
                      githubLabel: e.target.value,
                    }))
                  }
                  placeholder="GitHub Publik"
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none disabled:opacity-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-3.5 py-2.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={navbarConfig.showThemeToggle}
                  onChange={(e) =>
                    setNavbarConfig((prev) => ({
                      ...prev,
                      showThemeToggle: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-secondary"
                />
                <span>Tampilkan Tombol Mode Gelap / Terang</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-3.5 py-2.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={navbarConfig.showGithubButton}
                  onChange={(e) =>
                    setNavbarConfig((prev) => ({
                      ...prev,
                      showGithubButton: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-secondary"
                />
                <span>Tampilkan Tombol GitHub di Kanan Navbar</span>
              </label>
            </div>

            {navbarConfig.showGithubButton ? (
              <div
                className={`rounded-[10px] border px-3.5 py-2.5 text-xs ${
                  chromeContext?.githubUrl
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                }`}
              >
                {chromeContext?.githubUrl ? (
                  <span>
                    Tautan otomatis dari <strong>Kontak &amp; Sosial Media</strong>:{" "}
                    <code className="font-code underline">
                      {chromeContext.githubUrl}
                    </code>
                  </span>
                ) : (
                  <span>
                    Tombol GitHub Publik saat ini <strong>disembunyikan otomatis</strong>{" "}
                    karena tautan GitHub pada <strong>Kelola Halaman → Kontak &amp; Sosial Media</strong> masih kosong.
                  </span>
                )}
              </div>
            ) : null}

            {navbarConfig.showGithubButton ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Warna Background Tombol Kanan (opsional)
                  </label>
                  <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-2 py-1">
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(navbarConfig.buttonBgColor)
                          ? navbarConfig.buttonBgColor
                          : "#0F254A"
                      }
                      onChange={(e) =>
                        setNavbarConfig((prev) => ({
                          ...prev,
                          buttonBgColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded-[5px] border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={navbarConfig.buttonBgColor}
                      onChange={(e) =>
                        setNavbarConfig((prev) => ({
                          ...prev,
                          buttonBgColor: e.target.value,
                        }))
                      }
                      maxLength={7}
                      placeholder="Default"
                      className="min-w-0 flex-1 bg-transparent font-code text-xs uppercase focus:outline-none"
                    />
                    {navbarConfig.buttonBgColor ? (
                      <button
                        type="button"
                        onClick={() =>
                          setNavbarConfig((prev) => ({
                            ...prev,
                            buttonBgColor: "",
                          }))
                        }
                        className="text-[11px] font-semibold text-on-surface-variant hover:text-primary"
                      >
                        Reset
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Warna Teks Tombol Kanan (opsional)
                  </label>
                  <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-2 py-1">
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(navbarConfig.buttonTextColor)
                          ? navbarConfig.buttonTextColor
                          : "#FFFFFF"
                      }
                      onChange={(e) =>
                        setNavbarConfig((prev) => ({
                          ...prev,
                          buttonTextColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded-[5px] border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={navbarConfig.buttonTextColor}
                      onChange={(e) =>
                        setNavbarConfig((prev) => ({
                          ...prev,
                          buttonTextColor: e.target.value,
                        }))
                      }
                      maxLength={7}
                      placeholder="Default"
                      className="min-w-0 flex-1 bg-transparent font-code text-xs uppercase focus:outline-none"
                    />
                    {navbarConfig.buttonTextColor ? (
                      <button
                        type="button"
                        onClick={() =>
                          setNavbarConfig((prev) => ({
                            ...prev,
                            buttonTextColor: "",
                          }))
                        }
                        className="text-[11px] font-semibold text-on-surface-variant hover:text-primary"
                      >
                        Reset
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Daftar Menu Navigasi (Bawaan + Section Tambahan + Link Eksternal) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-primary">
                    Daftar Menu Navigasi ({navbarConfig.links.length})
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    Gunakan tombol ikon mata untuk menyembunyikan atau
                    menampilkan menu. Untuk menu bawaan &amp; section tambahan,
                    status hide/show otomatis <strong>sinkron</strong> dengan{" "}
                    <strong>Susunan Layout &amp; Section Landing Page</strong>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setNavbarConfig((prev) => ({
                      ...prev,
                      links: [
                        ...prev.links,
                        {
                          label: "Link Eksternal",
                          href: "https://",
                          kind: "external",
                          isDefault: false,
                          showInNavbar: true,
                          target: "_blank",
                        },
                      ],
                    }))
                  }
                  className="shrink-0 rounded-[8px] border border-secondary/50 bg-primary-container/40 px-3 py-1.5 text-xs font-semibold text-secondary hover:border-secondary"
                >
                  + Tambah Link Eksternal
                </button>
              </div>

              <div className="space-y-2">
                {navbarConfig.links.map((item, idx) => {
                  const isDefaultItem =
                    item.kind === "default" || Boolean(item.isDefault);
                  const isCustomSectionItem =
                    item.kind === "custom_section" ||
                    (!isDefaultItem && Boolean(item.sectionKey));
                  const isExternalItem = !isDefaultItem && !isCustomSectionItem;
                  const sectionHidden =
                    (isDefaultItem || isCustomSectionItem) &&
                    Boolean(item.sectionKey) &&
                    navSectionActiveMap[item.sectionKey!] === false;
                  const externalHidden =
                    isExternalItem && item.showInNavbar === false;
                  const isRowVisible = isExternalItem
                    ? !externalHidden
                    : !sectionHidden;

                  return (
                    <div
                      key={`${item.sectionKey ?? "ext"}-${idx}`}
                      className={`grid grid-cols-1 gap-2 rounded-[12px] border p-2.5 sm:grid-cols-12 sm:items-center ${
                        sectionHidden ||
                        externalHidden ||
                        (isCustomSectionItem && item.showInNavbar === false)
                          ? "border-dashed border-outline-variant/70 bg-surface-low/30"
                          : "border-outline-variant/80 bg-surface-low/60"
                      }`}
                    >
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) => {
                            const nextLabel = e.target.value;
                            setNavbarConfig((prev) => ({
                              ...prev,
                              links: prev.links.map((l, i) =>
                                i === idx ? { ...l, label: nextLabel } : l
                              ),
                            }));
                          }}
                          placeholder="Label Menu"
                          className="w-full rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs font-semibold"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        {!isExternalItem ? (
                          <div className="flex items-center justify-between gap-2 rounded-[8px] border border-outline-variant/60 bg-surface-low px-2.5 py-1.5">
                            <span className="truncate font-code text-xs text-on-surface-variant">
                              {item.href}
                            </span>
                            {sectionHidden ? (
                              <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                Auto-Hide
                              </span>
                            ) : (
                              <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                Aktif
                              </span>
                            )}
                          </div>
                        ) : (
                          <input
                            type="url"
                            value={item.href}
                            onChange={(e) => {
                              const nextHref = e.target.value;
                              setNavbarConfig((prev) => ({
                                ...prev,
                                links: prev.links.map((l, i) =>
                                  i === idx ? { ...l, href: nextHref } : l
                                ),
                              }));
                            }}
                            placeholder="https://contoh.com"
                            className="w-full rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1.5 font-code text-xs"
                          />
                        )}
                      </div>

                      <div className="sm:col-span-3">
                        {isDefaultItem ? (
                          <span className="inline-flex items-center gap-1 rounded-[8px] border border-outline-variant/60 bg-surface-card/70 px-2.5 py-1.5 font-code text-[11px] text-on-surface-variant">
                            🔒 Menu Bawaan
                          </span>
                        ) : isCustomSectionItem ? (
                          <label className="flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-[11px] font-semibold text-primary">
                            <input
                              type="checkbox"
                              checked={item.showInNavbar !== false}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setNavbarConfig((prev) => ({
                                  ...prev,
                                  links: prev.links.map((l, i) =>
                                    i === idx
                                      ? { ...l, showInNavbar: checked }
                                      : l
                                  ),
                                }));
                              }}
                              className="h-3.5 w-3.5 accent-secondary"
                            />
                            <span className="truncate">Tampil di Navbar</span>
                          </label>
                        ) : (
                          <select
                            value={item.target === "_self" ? "_self" : "_blank"}
                            onChange={(e) => {
                              const nextTarget = e.target
                                .value as NavbarLinkTarget;
                              setNavbarConfig((prev) => ({
                                ...prev,
                                links: prev.links.map((l, i) =>
                                  i === idx ? { ...l, target: nextTarget } : l
                                ),
                              }));
                            }}
                            className="w-full rounded-[8px] border border-outline-variant bg-surface-card px-2 py-1.5 text-xs"
                          >
                            <option value="_blank">Buka di Tab Baru ↗</option>
                            <option value="_self">Buka di Tab Sama</option>
                          </select>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-1 sm:col-span-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (isExternalItem) {
                              setNavbarConfig((prev) => ({
                                ...prev,
                                links: prev.links.map((l, i) =>
                                  i === idx
                                    ? {
                                        ...l,
                                        showInNavbar: l.showInNavbar === false,
                                      }
                                    : l
                                ),
                              }));
                            } else if (item.sectionKey) {
                              const secKey = item.sectionKey;
                              setNavSectionActiveMap((prev) => ({
                                ...prev,
                                [secKey]: prev[secKey] === false,
                              }));
                            }
                          }}
                          title={
                            isExternalItem
                              ? isRowVisible
                                ? "Sembunyikan Link Eksternal di Navbar"
                                : "Tampilkan Link Eksternal di Navbar"
                              : isRowVisible
                                ? "Sembunyikan section & menu (sinkron dengan Susunan Layout)"
                                : "Tampilkan section & menu (sinkron dengan Susunan Layout)"
                          }
                          aria-label={
                            isRowVisible
                              ? `Sembunyikan ${item.label}`
                              : `Tampilkan ${item.label}`
                          }
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-[7px] border transition-colors ${
                            isRowVisible
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:border-emerald-500 dark:text-emerald-300"
                              : "border-outline-variant bg-surface-card text-on-surface-variant hover:border-secondary hover:text-secondary"
                          }`}
                        >
                          {isRowVisible ? (
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 24 24"
                              className="h-3.5 w-3.5 fill-none stroke-current"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                          ) : (
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 24 24"
                              className="h-3.5 w-3.5 fill-none stroke-current"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                              <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                              <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                              <line x1="2" x2="22" y1="2" y2="22" />
                            </svg>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            setNavbarConfig((prev) => {
                              const next = [...prev.links];
                              const [moved] = next.splice(idx, 1);
                              next.splice(idx - 1, 0, moved);
                              return { ...prev, links: next };
                            })
                          }
                          title="Geser ke atas"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-card text-xs hover:border-secondary disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === navbarConfig.links.length - 1}
                          onClick={() =>
                            setNavbarConfig((prev) => {
                              const next = [...prev.links];
                              const [moved] = next.splice(idx, 1);
                              next.splice(idx + 1, 0, moved);
                              return { ...prev, links: next };
                            })
                          }
                          title="Geser ke bawah"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-card text-xs hover:border-secondary disabled:opacity-30"
                        >
                          ↓
                        </button>
                        {isExternalItem ? (
                          <button
                            type="button"
                            onClick={() =>
                              setNavbarConfig((prev) => ({
                                ...prev,
                                links: prev.links.filter((_, i) => i !== idx),
                              }))
                            }
                            title="Hapus Link Eksternal"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-card text-xs text-red-600 hover:border-red-500/60 dark:text-red-400"
                          >
                            ✕
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {/* Pengaturan Footer Utama (sys_footer) */}
        {isFooter ? (
          <div className="space-y-5 border-t border-outline-variant/60 pt-4">
            <p className="text-xs text-on-surface-variant">
              Atur tampilan footer bawah pada seluruh halaman publik. Setiap
              perubahan langsung terlihat pada{" "}
              <strong>Pratinjau Realtime</strong> di atas dan baru diterapkan ke
              website publik setelah Anda menekan <strong>Terapkan</strong>.
            </p>

            {/* Warna Background & Teks Footer */}
            <div className="space-y-3 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-primary">
                  Warna Background &amp; Teks Footer
                </p>
                <div className="flex items-center gap-1 rounded-[9px] border border-outline-variant bg-surface-card p-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setFooterConfig((prev) => ({
                        ...prev,
                        bgType: "default",
                      }))
                    }
                    className={`rounded-[7px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      footerConfig.bgType === "default"
                        ? "bg-primary text-on-primary"
                        : "text-on-surface-variant hover:text-primary"
                    }`}
                  >
                    Default Tema
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFooterConfig((prev) => ({
                        ...prev,
                        bgType: "color",
                      }))
                    }
                    className={`rounded-[7px] px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      footerConfig.bgType === "color"
                        ? "bg-primary text-on-primary"
                        : "text-on-surface-variant hover:text-primary"
                    }`}
                  >
                    Warna Solid
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Warna Background Footer
                  </label>
                  <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-2 py-1">
                    <input
                      type="color"
                      disabled={footerConfig.bgType !== "color"}
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(footerConfig.bgColor)
                          ? footerConfig.bgColor
                          : "#F1F5F9"
                      }
                      onChange={(e) =>
                        setFooterConfig((prev) => ({
                          ...prev,
                          bgColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded-[5px] border-0 bg-transparent p-0 disabled:opacity-40"
                    />
                    <input
                      type="text"
                      disabled={footerConfig.bgType !== "color"}
                      value={footerConfig.bgColor}
                      onChange={(e) =>
                        setFooterConfig((prev) => ({
                          ...prev,
                          bgColor: e.target.value,
                        }))
                      }
                      maxLength={7}
                      placeholder="#F1F5F9"
                      className="min-w-0 flex-1 bg-transparent font-code text-xs uppercase focus:outline-none disabled:opacity-40"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Warna Teks Footer (kosong = otomatis tema)
                  </label>
                  <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-2 py-1">
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(footerConfig.textColor)
                          ? footerConfig.textColor
                          : "#0F254A"
                      }
                      onChange={(e) =>
                        setFooterConfig((prev) => ({
                          ...prev,
                          textColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded-[5px] border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={footerConfig.textColor}
                      onChange={(e) =>
                        setFooterConfig((prev) => ({
                          ...prev,
                          textColor: e.target.value,
                        }))
                      }
                      maxLength={7}
                      placeholder="Otomatis"
                      className="min-w-0 flex-1 bg-transparent font-code text-xs uppercase focus:outline-none"
                    />
                    {footerConfig.textColor ? (
                      <button
                        type="button"
                        onClick={() =>
                          setFooterConfig((prev) => ({
                            ...prev,
                            textColor: "",
                          }))
                        }
                        className="text-[11px] font-semibold text-on-surface-variant hover:text-primary"
                      >
                        Reset
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-3.5 py-2.5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={footerConfig.showBrandName}
                  onChange={(e) =>
                    setFooterConfig((prev) => ({
                      ...prev,
                      showBrandName: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-secondary"
                />
                <span>Tampilkan Nama Website di Footer</span>
              </label>

              <div className="flex items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-3 py-1.5">
                <label className="text-xs font-semibold text-on-surface-variant">
                  Tata Letak:
                </label>
                <select
                  value={footerConfig.alignment}
                  onChange={(e) =>
                    setFooterConfig((prev) => ({
                      ...prev,
                      alignment: e.target.value as FooterAlignment,
                    }))
                  }
                  className="min-w-0 flex-1 rounded-[8px] border border-outline-variant bg-surface-card px-2 py-1 text-xs"
                >
                  <option value="between">Kiri &amp; Kanan (Default)</option>
                  <option value="center">Rata Tengah</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Teks Hak Cipta / Copyright (kosongkan untuk otomatis © Tahun
                Nama Website)
              </label>
              <input
                type="text"
                value={footerConfig.copyrightText}
                onChange={(e) =>
                  setFooterConfig((prev) => ({
                    ...prev,
                    copyrightText: e.target.value,
                  }))
                }
                placeholder={`© ${new Date().getFullYear()} ${chromeContext?.siteName ?? "JawaDev"}`}
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Catatan / Tagline Singkat Footer (Opsional)
              </label>
              <input
                type="text"
                value={footerConfig.tagline}
                onChange={(e) =>
                  setFooterConfig((prev) => ({
                    ...prev,
                    tagline: e.target.value,
                  }))
                }
                placeholder="Contoh: Dibangun terbuka untuk komunitas & UMKM Indonesia."
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>
          </div>
        ) : null}

        {/* Pengaturan Section Bawaan Sistem */}
        {isSystem &&
        !isHero &&
        !isProjects &&
        !isArticles &&
        !isTech &&
        !isPartners &&
        !isCtaBanner &&
        !isContact &&
        !isNavbar &&
        !isFooter ? (
          <div className="space-y-3 border-t border-outline-variant/60 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-on-surface-variant">
                Section bawaan sistem (<code className="font-code">{section.key}</code>). Anda dapat mengubah judul/deskripsi tampilan atau menyembunyikannya.
              </p>
              {quickLink ? (
                <Link
                  href={quickLink.href}
                  className="rounded-[8px] border border-secondary/40 bg-primary-container/40 px-3 py-1 text-xs font-semibold text-secondary hover:border-secondary"
                >
                  {quickLink.label}
                </Link>
              ) : null}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Judul / Heading Section
              </label>
              <input
                type="text"
                value={sysTitle}
                onChange={(e) => setSysTitle(e.target.value)}
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold">
                Subjudul / Deskripsi Section
              </label>
              <textarea
                rows={3}
                value={sysSubtitle}
                onChange={(e) => setSysSubtitle(e.target.value)}
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm focus:border-secondary focus:outline-none"
              />
            </div>

            {section.key === "sys_cta_banner" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">
                    Label Tombol CTA
                  </label>
                  <input
                    type="text"
                    value={sysBtnLabel}
                    onChange={(e) => setSysBtnLabel(e.target.value)}
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold">
                    URL Tombol CTA
                  </label>
                  <input
                    type="text"
                    value={sysBtnUrl}
                    onChange={(e) => setSysBtnUrl(e.target.value)}
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-sm"
                  />
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Setelan Template Grid Konten Lengkap (content_grid) */}
        {isContentGridTemplate ? (
          <div className="space-y-5 border-t border-outline-variant/60 pt-4">
            <p className="text-xs text-on-surface-variant">
              Atur judul, jumlah kolom, warna kartu, ikon, serta isi &amp; warna
              badge tiap kartu. Setiap perubahan langsung terlihat pada{" "}
              <strong>Pratinjau Realtime</strong> di atas dan baru tampil di
              Landing Page publik setelah menekan <strong>Terapkan</strong>.
            </p>

            {/* Header Section Grid */}
            <div className="space-y-3 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-4">
              <p className="text-xs font-bold text-primary">
                Header &amp; Tata Letak Grid
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Judul Section Grid
                  </label>
                  <input
                    type="text"
                    value={contentGridConfig.title}
                    onChange={(e) =>
                      setContentGridConfig((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Subjudul / Deskripsi
                  </label>
                  <input
                    type="text"
                    value={contentGridConfig.subtitle}
                    onChange={(e) =>
                      setContentGridConfig((prev) => ({
                        ...prev,
                        subtitle: e.target.value,
                      }))
                    }
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Perataan Header
                  </label>
                  <select
                    value={contentGridConfig.alignment}
                    onChange={(e) =>
                      setContentGridConfig((prev) => ({
                        ...prev,
                        alignment:
                          e.target.value === "center" ? "center" : "left",
                      }))
                    }
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs"
                  >
                    <option value="left">Rata Kiri (Default)</option>
                    <option value="center">Rata Tengah</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Banyak Kartu dalam 1 Baris
                  </label>
                  <select
                    value={contentGridConfig.columnsDesktop}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setContentGridConfig((prev) => ({
                        ...prev,
                        columnsDesktop:
                          v === 1 ? 1 : v === 2 ? 2 : v === 4 ? 4 : 3,
                      }));
                    }}
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs"
                  >
                    <option value={1}>1 Kartu / baris</option>
                    <option value={2}>2 Kartu / baris</option>
                    <option value={3}>3 Kartu / baris (Default)</option>
                    <option value={4}>4 Kartu / baris</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Animasi Jika Lebih dari Batas Baris
                  </label>
                  <select
                    value={contentGridConfig.overflowBehavior}
                    onChange={(e) =>
                      setContentGridConfig((prev) => ({
                        ...prev,
                        overflowBehavior: e.target
                          .value as ContentGridOverflowMode,
                      }))
                    }
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs"
                  >
                    <option value="grid">Grid Multi-Baris (Default)</option>
                    <option value="carousel">
                      Slider / Card Carousel + Dots
                    </option>
                    <option value="marquee">
                      Marquee Bergerak Mendatar (Loop)
                    </option>
                    <option value="scroll">
                      Scroll Horizontal (Geser / Swipe)
                    </option>
                  </select>
                </div>

                {contentGridConfig.overflowBehavior === "carousel" ? (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-on-surface-variant">
                      Auto-Slide (detik, 0 = manual)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={15}
                      value={contentGridConfig.autoPlaySeconds}
                      onChange={(e) =>
                        setContentGridConfig((prev) => ({
                          ...prev,
                          autoPlaySeconds: Math.max(
                            0,
                            Math.min(15, Number(e.target.value) || 0)
                          ),
                        }))
                      }
                      className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-2.5 py-1.5 font-code text-xs"
                    />
                  </div>
                ) : null}

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Warna Judul (opsional)
                  </label>
                  <div className="flex items-center gap-1.5 rounded-[10px] border border-outline-variant bg-surface-card px-2 py-1">
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(contentGridConfig.titleColor)
                          ? contentGridConfig.titleColor
                          : "#0F254A"
                      }
                      onChange={(e) =>
                        setContentGridConfig((prev) => ({
                          ...prev,
                          titleColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded-[5px] border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={contentGridConfig.titleColor}
                      onChange={(e) =>
                        setContentGridConfig((prev) => ({
                          ...prev,
                          titleColor: e.target.value,
                        }))
                      }
                      maxLength={7}
                      placeholder="Default"
                      className="min-w-0 flex-1 bg-transparent font-code text-[11px] uppercase focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-on-surface-variant">
                    Warna Subjudul (opsional)
                  </label>
                  <div className="flex items-center gap-1.5 rounded-[10px] border border-outline-variant bg-surface-card px-2 py-1">
                    <input
                      type="color"
                      value={
                        /^#[0-9a-fA-F]{6}$/.test(
                          contentGridConfig.subtitleColor
                        )
                          ? contentGridConfig.subtitleColor
                          : "#475569"
                      }
                      onChange={(e) =>
                        setContentGridConfig((prev) => ({
                          ...prev,
                          subtitleColor: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-6 w-6 cursor-pointer rounded-[5px] border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={contentGridConfig.subtitleColor}
                      onChange={(e) =>
                        setContentGridConfig((prev) => ({
                          ...prev,
                          subtitleColor: e.target.value,
                        }))
                      }
                      maxLength={7}
                      placeholder="Default"
                      className="min-w-0 flex-1 bg-transparent font-code text-[11px] uppercase focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Gaya & Warna Kartu */}
            <div className="space-y-3 rounded-[12px] border border-outline-variant/70 bg-surface-low/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-primary">
                  Warna Kartu Konten (kosongkan = otomatis tema)
                </p>
                {contentGridConfig.cardBgColor ||
                contentGridConfig.cardBorderColor ||
                contentGridConfig.cardTitleColor ||
                contentGridConfig.cardDescColor ? (
                  <button
                    type="button"
                    onClick={() =>
                      setContentGridConfig((prev) => ({
                        ...prev,
                        cardBgColor: "",
                        cardBorderColor: "",
                        cardTitleColor: "",
                        cardDescColor: "",
                      }))
                    }
                    className="text-[11px] font-semibold text-secondary hover:underline"
                  >
                    Reset Warna Kartu
                  </button>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {(
                  [
                    {
                      field: "cardBgColor",
                      label: "Background Kartu",
                      fallback: "#FFFFFF",
                    },
                    {
                      field: "cardBorderColor",
                      label: "Border Kartu",
                      fallback: "#CBD5E1",
                    },
                    {
                      field: "cardTitleColor",
                      label: "Judul Kartu",
                      fallback: "#0F254A",
                    },
                    {
                      field: "cardDescColor",
                      label: "Deskripsi Kartu",
                      fallback: "#475569",
                    },
                  ] as const
                ).map((c) => (
                  <div key={c.field} className="space-y-1">
                    <label className="block text-[11px] font-semibold text-on-surface-variant">
                      {c.label}
                    </label>
                    <div className="flex items-center gap-1.5 rounded-[10px] border border-outline-variant bg-surface-card px-2 py-1">
                      <input
                        type="color"
                        value={
                          /^#[0-9a-fA-F]{6}$/.test(contentGridConfig[c.field])
                            ? contentGridConfig[c.field]
                            : c.fallback
                        }
                        onChange={(e) =>
                          setContentGridConfig((prev) => ({
                            ...prev,
                            [c.field]: e.target.value.toUpperCase(),
                          }))
                        }
                        className="h-6 w-6 cursor-pointer rounded-[5px] border-0 bg-transparent p-0"
                      />
                      <input
                        type="text"
                        value={contentGridConfig[c.field]}
                        onChange={(e) =>
                          setContentGridConfig((prev) => ({
                            ...prev,
                            [c.field]: e.target.value,
                          }))
                        }
                        maxLength={7}
                        placeholder="Default"
                        className="min-w-0 flex-1 bg-transparent font-code text-[11px] uppercase focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Daftar Kartu Konten Interaktif */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-primary">
                  Daftar Kartu Konten ({contentGridConfig.items.length})
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setContentGridConfig((prev) => ({
                      ...prev,
                      items: [
                        ...prev.items,
                        {
                          title: "Kartu Baru",
                          description: "Deskripsi singkat konten kartu ini.",
                          badge: "Unggulan",
                          badgeBgColor: "#DBEAFE",
                          badgeTextColor: "#1D4ED8",
                          showIcon: true,
                          iconKey: "sparkle",
                          iconColor: "#2563EB",
                          linkLabel: "",
                          linkUrl: "",
                        },
                      ],
                    }))
                  }
                  className="rounded-[8px] border border-secondary/50 bg-primary-container/40 px-3 py-1.5 text-xs font-semibold text-secondary hover:border-secondary"
                >
                  + Tambah Kartu
                </button>
              </div>

              <div className="space-y-3">
                {contentGridConfig.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="space-y-3 rounded-[14px] border border-outline-variant/80 bg-surface-low/60 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/50 pb-2">
                      <span className="font-code text-xs font-bold text-secondary">
                        Kartu #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            setContentGridConfig((prev) => {
                              const next = [...prev.items];
                              const [moved] = next.splice(idx, 1);
                              next.splice(idx - 1, 0, moved);
                              return { ...prev, items: next };
                            })
                          }
                          title="Geser ke atas"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-card text-xs hover:border-secondary disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === contentGridConfig.items.length - 1}
                          onClick={() =>
                            setContentGridConfig((prev) => {
                              const next = [...prev.items];
                              const [moved] = next.splice(idx, 1);
                              next.splice(idx + 1, 0, moved);
                              return { ...prev, items: next };
                            })
                          }
                          title="Geser ke bawah"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-card text-xs hover:border-secondary disabled:opacity-30"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          disabled={contentGridConfig.items.length <= 1}
                          onClick={() =>
                            setContentGridConfig((prev) => ({
                              ...prev,
                              items: prev.items.filter((_, i) => i !== idx),
                            }))
                          }
                          title="Hapus kartu"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] border border-outline-variant bg-surface-card text-xs text-red-600 hover:border-red-500/60 disabled:opacity-30 dark:text-red-400"
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    {/* Baris 1: Judul & Deskripsi */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => {
                          const v = e.target.value;
                          setContentGridConfig((prev) => ({
                            ...prev,
                            items: prev.items.map((it, i) =>
                              i === idx ? { ...it, title: v } : it
                            ),
                          }));
                        }}
                        placeholder="Judul Kartu *"
                        className="w-full rounded-[9px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs font-semibold"
                      />
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => {
                          const v = e.target.value;
                          setContentGridConfig((prev) => ({
                            ...prev,
                            items: prev.items.map((it, i) =>
                              i === idx ? { ...it, description: v } : it
                            ),
                          }));
                        }}
                        placeholder="Deskripsi singkat kartu..."
                        className="w-full rounded-[9px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs"
                      />
                    </div>

                    {/* Baris 2: Badge + Warna Badge & Ikon Opsional */}
                    <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12 lg:items-center">
                      <div className="lg:col-span-3">
                        <input
                          type="text"
                          value={item.badge}
                          onChange={(e) => {
                            const v = e.target.value;
                            setContentGridConfig((prev) => ({
                              ...prev,
                              items: prev.items.map((it, i) =>
                                i === idx ? { ...it, badge: v } : it
                              ),
                            }));
                          }}
                          placeholder="Teks Badge (opsional)"
                          className="w-full rounded-[9px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 lg:col-span-4">
                        <div
                          title="Warna Background Badge"
                          className="flex flex-1 items-center gap-1 rounded-[9px] border border-outline-variant bg-surface-card px-2 py-1"
                        >
                          <input
                            type="color"
                            value={
                              /^#[0-9a-fA-F]{6}$/.test(item.badgeBgColor)
                                ? item.badgeBgColor
                                : "#DBEAFE"
                            }
                            onChange={(e) => {
                              const v = e.target.value.toUpperCase();
                              setContentGridConfig((prev) => ({
                                ...prev,
                                items: prev.items.map((it, i) =>
                                  i === idx ? { ...it, badgeBgColor: v } : it
                                ),
                              }));
                            }}
                            className="h-5 w-5 cursor-pointer rounded-[4px] border-0 bg-transparent p-0"
                          />
                          <input
                            type="text"
                            value={item.badgeBgColor}
                            onChange={(e) => {
                              const v = e.target.value;
                              setContentGridConfig((prev) => ({
                                ...prev,
                                items: prev.items.map((it, i) =>
                                  i === idx ? { ...it, badgeBgColor: v } : it
                                ),
                              }));
                            }}
                            maxLength={7}
                            placeholder="Bg Badge"
                            className="min-w-0 flex-1 bg-transparent font-code text-[10.5px] uppercase focus:outline-none"
                          />
                        </div>

                        <div
                          title="Warna Teks Badge"
                          className="flex flex-1 items-center gap-1 rounded-[9px] border border-outline-variant bg-surface-card px-2 py-1"
                        >
                          <input
                            type="color"
                            value={
                              /^#[0-9a-fA-F]{6}$/.test(item.badgeTextColor)
                                ? item.badgeTextColor
                                : "#1D4ED8"
                            }
                            onChange={(e) => {
                              const v = e.target.value.toUpperCase();
                              setContentGridConfig((prev) => ({
                                ...prev,
                                items: prev.items.map((it, i) =>
                                  i === idx ? { ...it, badgeTextColor: v } : it
                                ),
                              }));
                            }}
                            className="h-5 w-5 cursor-pointer rounded-[4px] border-0 bg-transparent p-0"
                          />
                          <input
                            type="text"
                            value={item.badgeTextColor}
                            onChange={(e) => {
                              const v = e.target.value;
                              setContentGridConfig((prev) => ({
                                ...prev,
                                items: prev.items.map((it, i) =>
                                  i === idx ? { ...it, badgeTextColor: v } : it
                                ),
                              }));
                            }}
                            maxLength={7}
                            placeholder="Teks Badge"
                            className="min-w-0 flex-1 bg-transparent font-code text-[10.5px] uppercase focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 lg:col-span-5">
                        <label className="flex cursor-pointer items-center gap-1.5 rounded-[9px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-[11px] font-semibold">
                          <input
                            type="checkbox"
                            checked={item.showIcon}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setContentGridConfig((prev) => ({
                                ...prev,
                                items: prev.items.map((it, i) =>
                                  i === idx ? { ...it, showIcon: checked } : it
                                ),
                              }));
                            }}
                            className="h-3.5 w-3.5 accent-secondary"
                          />
                          <span>Pakai Ikon</span>
                        </label>

                        {item.showIcon ? (
                          <button
                            type="button"
                            onClick={() => setGridIconPickerIdx(idx)}
                            className="flex flex-1 items-center gap-2 rounded-[9px] border border-outline-variant bg-surface-card px-2 py-1 text-left hover:border-secondary"
                          >
                            <TechIconBadge
                              iconKey={item.iconKey}
                              iconUrl={item.iconUrl}
                              iconColor={item.iconColor}
                              size="sm"
                            />
                            <span className="truncate text-[11px] font-semibold text-primary">
                              Pilih Ikon &amp; Warna
                            </span>
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {/* Baris 3: Tautan Opsional */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={item.linkLabel}
                        onChange={(e) => {
                          const v = e.target.value;
                          setContentGridConfig((prev) => ({
                            ...prev,
                            items: prev.items.map((it, i) =>
                              i === idx ? { ...it, linkLabel: v } : it
                            ),
                          }));
                        }}
                        placeholder="Label Link (opsional, mis: Pelajari)"
                        className="w-full rounded-[9px] border border-outline-variant bg-surface-card px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={item.linkUrl}
                        onChange={(e) => {
                          const v = e.target.value;
                          setContentGridConfig((prev) => ({
                            ...prev,
                            items: prev.items.map((it, i) =>
                              i === idx ? { ...it, linkUrl: v } : it
                            ),
                          }));
                        }}
                        placeholder="URL Link (opsional, mis: /proyek)"
                        className="w-full rounded-[9px] border border-outline-variant bg-surface-card px-2.5 py-1.5 font-code text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {section.type === "custom_html" ? (
          <div className="space-y-4 border-t border-outline-variant/60 pt-4">
            {/* Generator Kode HTML dengan Gemini AI */}
            <div className="space-y-2 rounded-[14px] border border-secondary/35 bg-primary-container/30 p-4">
              <p className="text-xs font-bold text-primary">
                ✨ Generate Kode HTML dengan Gemini AI
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={aiInstruction}
                  onChange={(e) => setAiInstruction(e.target.value)}
                  placeholder="Tulis instruksi HTML, mis: Buat section FAQ 4 pertanyaan dalam grid 2 kolom yang rapi..."
                  className="min-w-0 flex-1 rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs text-on-surface focus:border-secondary focus:outline-none"
                />
                <button
                  type="button"
                  disabled={aiGenerating}
                  onClick={() => void handleGenerateHtmlAi()}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-secondary px-4 py-2 text-xs font-semibold text-on-secondary transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <svg
                    className={`h-3.5 w-3.5 ${aiGenerating ? "animate-spin" : ""}`}
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12 2 14.4 8.6 21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2Zm7 13 1.1 2.9L23 19l-2.9 1.1L19 23l-1.1-2.9L15 19l2.9-1.1L19 15Z" />
                  </svg>
                  <span>
                    {aiGenerating ? "Membuat HTML..." : "Generate Kode HTML"}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold">
                Editor HTML / Tailwind Aman (Tag &lt;script&gt;, iframe &amp;
                atribut on* otomatis dihapus server)
              </label>
              <button
                type="button"
                onClick={() => void refreshCustomPreview()}
                className="rounded-[8px] border border-outline-variant bg-surface-card px-3 py-1 text-xs font-semibold hover:border-secondary"
              >
                Perbarui Pratinjau Aman
              </button>
            </div>
            <textarea
              rows={9}
              value={customHtml}
              onChange={(e) => setCustomHtml(e.target.value)}
              className="w-full rounded-[12px] border border-outline-variant bg-[#0A0D12] p-3 font-code text-xs text-slate-100"
            />
            <p className="text-[11px] text-on-surface-variant">
              Klik <strong>Perbarui Pratinjau Aman</strong> di atas (atau
              gunakan tombol <strong>Generate Kode HTML</strong>) untuk melihat
              hasil sanitasi server langsung pada{" "}
              <strong>Pratinjau Realtime</strong> di bagian atas halaman.
            </p>
          </div>
        ) : null}

        {feedback ? (
          <p
            role="status"
            className={`text-xs font-medium ${
              feedback.type === "success"
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {feedback.text}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex gap-2">
            <Link
              href="/admin/pages"
              className="rounded-[12px] border border-outline-variant px-4 py-2 text-sm font-semibold text-on-surface-variant hover:border-secondary"
            >
              ← Kembali
            </Link>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleReset()}
              className="rounded-[12px] border border-outline-variant px-4 py-2 text-sm font-semibold text-on-surface-variant hover:border-amber-500 hover:text-amber-600"
            >
              Reset ke Bawaan
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasDraftChanges ? (
              <button
                type="button"
                disabled={saving}
                onClick={handleDiscardDraft}
                className="rounded-[12px] border border-outline-variant px-4 py-2.5 text-sm font-semibold text-on-surface-variant hover:border-secondary hover:text-secondary disabled:opacity-50"
              >
                Batalkan Draft
              </button>
            ) : null}
            <button
              type="submit"
              disabled={saving}
              aria-busy={saving || undefined}
              className="inline-flex items-center justify-center rounded-[12px] bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:opacity-90 disabled:opacity-60"
            >
              {saving ? (
                <ButtonLoadingContent label="Memproses..." />
              ) : hasRealtimePreview ? (
                "Terapkan"
              ) : (
                "Terapkan & Simpan Section"
              )}
            </button>
          </div>
        </div>
      </Card>

      {isTech && iconPickerIdx !== null && techConfig.items[iconPickerIdx] ? (
        <TechIconPickerModal
          open
          cardName={techConfig.items[iconPickerIdx].name}
          currentIconKey={techConfig.items[iconPickerIdx].iconKey}
          currentIconUrl={techConfig.items[iconPickerIdx].iconUrl}
          currentIconColor={techConfig.items[iconPickerIdx].iconColor}
          onClose={() => setIconPickerIdx(null)}
          onSelect={({ iconKey, iconUrl, iconColor }) => {
            setTechConfig((prev) => ({
              ...prev,
              items: prev.items.map((it, i) =>
                i === iconPickerIdx
                  ? { ...it, iconKey, iconUrl, iconColor }
                  : it
              ),
            }));
          }}
        />
      ) : null}
      {isPartners &&
      partnerIconPickerIdx !== null &&
      partnersConfig.items[partnerIconPickerIdx] ? (
        <TechIconPickerModal
          open
          cardName={partnersConfig.items[partnerIconPickerIdx].name}
          currentIconKey={partnersConfig.items[partnerIconPickerIdx].iconKey}
          currentIconUrl={partnersConfig.items[partnerIconPickerIdx].iconUrl}
          currentIconColor={getPartnerEffectiveColor(
            partnersConfig.items[partnerIconPickerIdx],
            partnerIconPickerIdx
          )}
          onClose={() => setPartnerIconPickerIdx(null)}
          onSelect={({ iconKey, iconUrl, iconColor }) => {
            setPartnersConfig((prev) => ({
              ...prev,
              items: prev.items.map((it, i) =>
                i === partnerIconPickerIdx
                  ? { ...it, iconKey, iconUrl, iconColor }
                  : it
              ),
            }));
          }}
        />
      ) : null}
      {isContentGridTemplate &&
      gridIconPickerIdx !== null &&
      contentGridConfig.items[gridIconPickerIdx] ? (
        <TechIconPickerModal
          open
          cardName={contentGridConfig.items[gridIconPickerIdx].title}
          currentIconKey={contentGridConfig.items[gridIconPickerIdx].iconKey}
          currentIconUrl={contentGridConfig.items[gridIconPickerIdx].iconUrl}
          currentIconColor={
            contentGridConfig.items[gridIconPickerIdx].iconColor
          }
          onClose={() => setGridIconPickerIdx(null)}
          onSelect={({ iconKey, iconUrl, iconColor }) => {
            setContentGridConfig((prev) => ({
              ...prev,
              items: prev.items.map((it, i) =>
                i === gridIconPickerIdx
                  ? {
                      ...it,
                      iconKey,
                      iconUrl,
                      iconColor: iconColor ?? it.iconColor,
                    }
                  : it
              ),
            }));
          }}
        />
      ) : null}
    </form>
  );
}
