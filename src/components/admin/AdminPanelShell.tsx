import type { ReactNode } from "react";
import {
  AdminShellClient,
  type AdminShellNavItem,
} from "@/components/admin/AdminShellClient";
import type { AuthenticatedAdmin } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";
import { getMaintenanceState } from "@/lib/system/maintenance";

export type AdminNavKey =
  | "dashboard"
  | "projects"
  | "articles"
  | "pages"
  | "settings"
  | "users"
  | "logs"
  | "maintenance"
  | "profile";

interface AdminPanelShellProps {
  admin: AuthenticatedAdmin;
  activeNav: AdminNavKey;
  title: string;
  badge?: string;
  headerAction?: ReactNode;
  children: ReactNode;
}

interface ShellMetaSnapshot {
  projectCount: number;
  articleCount: number;
  adminCount: number;
  maintenanceActive: boolean;
  siteName: string;
  logoUrl: string;
  fetchedAt: number;
}

const SHELL_META_TTL_MS = 15_000;
const globalForShellMeta = globalThis as unknown as {
  jawadevShellMeta?: ShellMetaSnapshot;
};

async function getAdminShellMeta(): Promise<ShellMetaSnapshot> {
  const now = Date.now();
  const cached = globalForShellMeta.jawadevShellMeta;
  if (cached && now - cached.fetchedAt < SHELL_META_TTL_MS) {
    return cached;
  }

  const snapshot: ShellMetaSnapshot = {
    projectCount: cached?.projectCount ?? 0,
    articleCount: cached?.articleCount ?? 0,
    adminCount: cached?.adminCount ?? 0,
    maintenanceActive: cached?.maintenanceActive ?? false,
    siteName: cached?.siteName ?? "JawaDev",
    logoUrl: cached?.logoUrl ?? "/images/brand/jawadev-logo.png",
    fetchedAt: now,
  };

  if (appEnv.DATABASE_URL) {
    try {
      const db = getDb();
      const [pCount, aCount, uCount, maint, brandRows] = await Promise.all([
        db.project.count({ where: { publishStatus: { not: "trash" } } }),
        db.article.count({ where: { publishStatus: { not: "trash" } } }),
        db.adminUser.count({ where: { isActive: true } }),
        getMaintenanceState(),
        db.siteSetting.findMany({
          where: { key: { in: ["site_name", "logo_url"] } },
        }),
      ]);
      snapshot.projectCount = pCount;
      snapshot.articleCount = aCount;
      snapshot.adminCount = uCount;
      snapshot.maintenanceActive = Boolean(maint.enabled);
      for (const row of brandRows) {
        if (row.key === "site_name" && row.value.trim()) {
          snapshot.siteName = row.value.trim();
        }
        if (row.key === "logo_url" && row.value.trim()) {
          snapshot.logoUrl = row.value.trim();
        }
      }
      globalForShellMeta.jawadevShellMeta = snapshot;
    } catch {
      // Fallback aman ke snapshot terakhir jika DB sementara melambat
    }
  }

  return snapshot;
}

export async function AdminPanelShell({
  admin,
  activeNav,
  title,
  badge,
  headerAction,
  children,
}: AdminPanelShellProps) {
  const {
    projectCount,
    articleCount,
    adminCount,
    maintenanceActive,
    siteName,
    logoUrl,
  } = await getAdminShellMeta();

  const allNavItems: Array<AdminShellNavItem & { visible: boolean }> = [
    {
      key: "dashboard",
      href: "/admin",
      label: "Dashboard",
      visible: hasPermission(admin.permissions, PERMISSIONS.DASHBOARD_VIEW),
    },
    {
      key: "projects",
      href: "/admin/projects",
      label: "Kelola Proyek",
      count: projectCount,
      visible: hasPermission(admin.permissions, PERMISSIONS.PROJECTS_READ),
    },
    {
      key: "articles",
      href: "/admin/articles",
      label: "Kelola Artikel",
      count: articleCount,
      visible: hasPermission(admin.permissions, PERMISSIONS.ARTICLES_READ),
    },
    {
      key: "pages",
      href: "/admin/pages",
      label: "Kelola Halaman",
      visible: hasPermission(admin.permissions, PERMISSIONS.PAGES_MANAGE),
    },
    {
      key: "settings",
      href: "/admin/settings",
      label: "Pengaturan Situs",
      visible: hasPermission(admin.permissions, PERMISSIONS.SETTINGS_MANAGE),
    },
    {
      key: "users",
      href: "/admin/users",
      label: "Kelola Admin",
      count: adminCount,
      visible: hasPermission(admin.permissions, PERMISSIONS.ADMINS_MANAGE),
    },
    {
      key: "logs",
      href: "/admin/logs",
      label: "Log & Sistem",
      visible: hasPermission(admin.permissions, PERMISSIONS.LOGS_VIEW),
    },
  ];

  const visibleNavItems: AdminShellNavItem[] = allNavItems
    .filter((item) => item.visible)
    .map(({ key, href, label, count }) => ({ key, href, label, count }));

  return (
    <AdminShellClient
      admin={{
        name: admin.name,
        username: admin.username,
        email: admin.email,
        roleName: admin.roleName,
        avatarUrl: admin.avatarUrl,
      }}
      navItems={visibleNavItems}
      activeNav={activeNav}
      siteName={siteName}
      logoUrl={logoUrl}
      maintenanceActive={maintenanceActive}
      title={title}
      badge={badge}
      headerAction={headerAction}
    >
      {children}
    </AdminShellClient>
  );
}
