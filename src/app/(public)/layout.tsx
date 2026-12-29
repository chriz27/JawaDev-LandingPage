import type { ReactNode } from "react";
import { mergeSocialLinks } from "@/components/public/ContactSectionView";
import { MaintenanceScreen } from "@/components/public/MaintenanceScreen";
import { PublicFooterView } from "@/components/public/PublicFooterView";
import { PublicNavbarView } from "@/components/public/PublicNavbarView";
import {
  getPublicLayoutChrome,
  getPublicSiteSettings,
} from "@/lib/public/queries";
import { getMaintenanceState } from "@/lib/system/maintenance";

export const dynamic = "force-dynamic";

export default async function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [maintenance, settings, chrome] = await Promise.all([
    getMaintenanceState(),
    getPublicSiteSettings(),
    getPublicLayoutChrome(),
  ]);

  const siteName = settings.site_name?.trim() || "JawaDev";
  const logoUrl = settings.logo_url?.trim() || "/images/brand/jawadev-logo.png";
  const socialLinks = mergeSocialLinks(settings, chrome.contactSocialLinks);

  // Saat Mode Maintenance aktif, seluruh landing page publik hanya menampilkan layar Maintenance (tanpa konten publik apa pun)
  if (maintenance.enabled) {
    return (
      <MaintenanceScreen
        siteName={siteName}
        logoUrl={logoUrl}
        message={maintenance.message}
        contactEmail={socialLinks.social_gmail || settings.contact_email}
        contactWhatsappUrl={socialLinks.social_whatsapp}
        socialGithub={socialLinks.social_github}
        socialInstagram={socialLinks.social_instagram}
        socialX={socialLinks.social_x}
        socialTelegram={socialLinks.social_telegram}
      />
    );
  }

  const githubUrl = socialLinks.social_github;
  const { navbar, footer } = chrome;

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background">
      {navbar.isActive ? (
        <PublicNavbarView
          config={navbar}
          siteName={siteName}
          logoUrl={logoUrl}
          githubUrl={githubUrl}
          activeSectionKeys={navbar.activeSectionKeys}
        />
      ) : null}

      <main className="flex-1">{children}</main>

      {footer.isActive ? (
        <PublicFooterView config={footer} siteName={siteName} />
      ) : null}
    </div>
  );
}
