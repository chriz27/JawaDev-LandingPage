import { MaintenanceScreen } from "@/components/public/MaintenanceScreen";
import { getPublicSiteSettings } from "@/lib/public/queries";
import { getMaintenanceState } from "@/lib/system/maintenance";

export const dynamic = "force-dynamic";

export default async function PublicMaintenancePage() {
  const [state, settings] = await Promise.all([
    getMaintenanceState(),
    getPublicSiteSettings(),
  ]);

  return (
    <MaintenanceScreen
      siteName={settings.site_name?.trim() || "JawaDev"}
      logoUrl={settings.logo_url?.trim() || "/images/brand/jawadev-logo.png"}
      message={state.message}
      contactEmail={settings.contact_email || settings.social_gmail}
      contactWhatsappUrl={settings.social_whatsapp}
      socialGithub={settings.social_github}
      socialInstagram={settings.social_instagram}
      socialX={settings.social_x}
      socialTelegram={settings.social_telegram}
    />
  );
}
