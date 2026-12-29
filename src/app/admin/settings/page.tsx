import { AdminPanelShell } from "@/components/admin/AdminPanelShell";
import { FraudDefenseSettingsCard } from "@/components/admin/FraudDefenseSettingsCard";
import { FullBackupRestoreCard } from "@/components/admin/FullBackupRestoreCard";
import { IntegrationsSettingsCard } from "@/components/admin/IntegrationsSettingsCard";
import { SiteSettingsForm } from "@/components/admin/SiteSettingsForm";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { requireAdmin } from "@/lib/auth/session";
import { getPublicFraudDefenseView } from "@/lib/cms/fraud-defense";
import { getPublicIntegrationsView } from "@/lib/cms/integrations";
import { getDb } from "@/lib/db";
import { getMaintenanceState } from "@/lib/system/maintenance";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const admin = await requireAdmin(PERMISSIONS.SETTINGS_MANAGE);
  const db = getDb();

  const [
    rows,
    maintenance,
    countsRows,
    backupLogs,
    integrationsView,
    fraudDefenseView,
  ] = await Promise.all([
    db.siteSetting.findMany(),
    getMaintenanceState(),
    db.$queryRaw<
      Array<{
        projects: bigint;
        articles: bigint;
        pages: bigint;
        admins: bigint;
        analytics: bigint;
      }>
    >`
      SELECT
        (SELECT COUNT(*) FROM "Project") AS projects,
        (SELECT COUNT(*) FROM "Article") AS articles,
        (SELECT COUNT(*) FROM "Page") AS pages,
        (SELECT COUNT(*) FROM "AdminUser") AS admins,
        (SELECT COUNT(*) FROM "AnalyticsEvent") AS analytics
    `,
    db.auditLog.findMany({
      where: {
        action: {
          in: [
            "cms_full_backup_downloaded",
            "cms_backup_downloaded",
            "cms_full_restore_executed",
          ],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 4,
      select: {
        id: true,
        action: true,
        details: true,
        createdAt: true,
      },
    }),
    getPublicIntegrationsView(),
    getPublicFraudDefenseView(),
  ]);

  const counts = countsRows[0];
  const projectCount = Number(counts?.projects ?? 0);
  const articleCount = Number(counts?.articles ?? 0);
  const pageCount = Number(counts?.pages ?? 0);
  const adminCount = Number(counts?.admins ?? 0);
  const analyticsCount = Number(counts?.analytics ?? 0);
  const map = new Map(rows.map((r) => [r.key, r.value]));

  const canManageMaintenance = hasPermission(
    admin.permissions,
    PERMISSIONS.MAINTENANCE_MANAGE
  );

  return (
    <AdminPanelShell
      admin={admin}
      activeNav="settings"
      title="Pengaturan"
      badge="v1.0.0"
      headerAction={
        <button
          type="submit"
          form="jawadev-settings-form"
          className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-primary px-4 text-xs font-semibold text-on-primary transition-opacity hover:opacity-90 sm:text-sm"
        >
          <span>Simpan Semua</span>
        </button>
      }
    >
      <div className="space-y-6">
        <SiteSettingsForm
          maintenanceEnabled={maintenance.enabled}
          maintenanceMessage={maintenance.message}
          canManageMaintenance={canManageMaintenance}
          googleRecaptchaActive={
            fraudDefenseView.enterpriseActive ||
            fraudDefenseView.recaptchaActive
          }
          rateLimitMaxAttempts={fraudDefenseView.maxFailedAttempts}
          rateLimitWindowSeconds={fraudDefenseView.windowSeconds}
          initialValues={{
            site_name: map.get("site_name") ?? "JawaDev",
            studio_name: map.get("studio_name") ?? "JawaDev Open-Source Lab",
            logo_url: map.get("logo_url") ?? "/images/brand/jawadev-logo.png",
            site_url: map.get("site_url") ?? "",
            contact_email: map.get("contact_email") ?? "",
            contact_whatsapp: map.get("contact_whatsapp") ?? "",
            tagline: map.get("tagline") ?? "",
            social_instagram: map.get("social_instagram") ?? "",
            social_youtube: map.get("social_youtube") ?? "",
            social_x: map.get("social_x") ?? "",
            social_reddit: map.get("social_reddit") ?? "",
            social_github: map.get("social_github") ?? "",
            social_tiktok: map.get("social_tiktok") ?? "",
            social_facebook: map.get("social_facebook") ?? "",
            social_discord: map.get("social_discord") ?? "",
            social_telegram: map.get("social_telegram") ?? "",
            social_whatsapp: map.get("social_whatsapp") ?? "",
            social_gmail: map.get("social_gmail") ?? "",
            social_linkedin: map.get("social_linkedin") ?? "",
            seo_meta_title: map.get("seo_meta_title") ?? "",
            seo_meta_description: map.get("seo_meta_description") ?? "",
            seo_keywords: map.get("seo_keywords") ?? "",
            seo_google_verification: map.get("seo_google_verification") ?? "",
            seo_allow_index:
              map.get("seo_allow_index") === "false" ? "false" : "true",
            seo_enable_og:
              map.get("seo_enable_og") === "false" ? "false" : "true",
            seo_enable_sitemap:
              map.get("seo_enable_sitemap") === "false" ? "false" : "true",
            seo_enable_jsonld:
              map.get("seo_enable_jsonld") === "false" ? "false" : "true",
          }}
        />

        <IntegrationsSettingsCard
          initialData={integrationsView}
          siteUrl={map.get("site_url") ?? ""}
        />

        <FraudDefenseSettingsCard initialData={fraudDefenseView} />

        <FullBackupRestoreCard
          isSuperadmin={admin.roleSlug === "superadmin"}
          dbSummary={{
            projects: projectCount,
            articles: articleCount,
            pages: pageCount,
            settings: rows.length,
            admins: adminCount,
            analytics: analyticsCount,
          }}
          recentBackups={backupLogs.map((l) => ({
            id: l.id,
            action: l.action,
            details: l.details,
            createdAt: l.createdAt.toLocaleString("id-ID", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            }),
          }))}
        />
      </div>
    </AdminPanelShell>
  );
}
