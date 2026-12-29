import { AdminPanelShell } from "@/components/admin/AdminPanelShell";
import { ProfileManager } from "@/components/admin/ProfileManager";
import { getAdminSecurityPrefs } from "@/lib/auth/security-prefs";
import { requireAdmin } from "@/lib/auth/session";
import { getResolvedIntegrations } from "@/lib/cms/integrations";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminProfilePage() {
  const admin = await requireAdmin();
  const db = getDb();

  const [activeSessions, securityPrefs, integrations] = await Promise.all([
    db.adminSession.findMany({
      where: {
        userId: admin.id,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        lastSeenAt: true,
      },
    }),
    getAdminSecurityPrefs(admin.id),
    getResolvedIntegrations(),
  ]);

  const googleSsoEnvReady = Boolean(
    integrations.googleOauth.enabled &&
      integrations.googleOauth.clientId &&
      integrations.googleOauth.clientSecret
  );
  const githubSsoEnvReady = Boolean(
    integrations.githubOauth.enabled &&
      integrations.githubOauth.clientId &&
      integrations.githubOauth.clientSecret
  );

  return (
    <AdminPanelShell
      admin={admin}
      activeNav="profile"
      title="Profil Admin Saya"
      badge={`@${admin.username}`}
    >
      <div className="mx-auto max-w-5xl">
        <ProfileManager
          initialProfile={{
            name: admin.name,
            username: admin.username,
            email: admin.email,
            bio: admin.bio ?? "",
            avatarUrl:
              admin.avatarUrl &&
              admin.avatarUrl !== "/images/brand/arya-avatar.png"
                ? admin.avatarUrl
                : "",
            roleName: admin.roleName,
          }}
          initialSecurity={{
            singleSessionOnly: securityPrefs.singleSessionOnly,
            twoFactorEnabled: securityPrefs.twoFactorEnabled,
            remainingBackupCodes: securityPrefs.twoFactorBackupHashes.length,
            ssoGoogleEnabled: securityPrefs.ssoGoogleEnabled,
            ssoGoogleEmail: securityPrefs.ssoGoogleEmail ?? admin.email,
            googleSsoEnvReady,
            ssoGithubEnabled: securityPrefs.ssoGithubEnabled,
            ssoGithubUsername: securityPrefs.ssoGithubUsername ?? "",
            githubSsoEnvReady,
          }}
          initialSessions={activeSessions.map((s) => ({
            id: s.id,
            ipAddress: s.ipAddress,
            userAgent: s.userAgent,
            createdAt: s.createdAt.toISOString(),
            lastSeenAt: s.lastSeenAt.toISOString(),
            isCurrent: s.id === admin.sessionId,
          }))}
        />
      </div>
    </AdminPanelShell>
  );
}
