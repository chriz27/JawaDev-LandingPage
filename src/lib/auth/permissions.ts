export type RoleSlug = "superadmin" | "admin" | "moderator" | "editor";

export type ContentStatus =
  | "draft"
  | "pending"
  | "schedule"
  | "publish"
  | "trash";

export const PERMISSIONS = {
  DASHBOARD_VIEW: "dashboard.view",
  PROJECTS_READ: "projects.read",
  PROJECTS_WRITE: "projects.write",
  PROJECTS_PUBLISH: "projects.publish",
  PROJECTS_DELETE: "projects.delete",
  ARTICLES_READ: "articles.read",
  ARTICLES_WRITE: "articles.write",
  ARTICLES_PUBLISH: "articles.publish",
  ARTICLES_DELETE: "articles.delete",
  PAGES_MANAGE: "pages.manage",
  PAGES_CUSTOM_HTML: "pages.custom_html",
  SETTINGS_MANAGE: "settings.manage",
  ADMINS_MANAGE: "admins.manage",
  LOGS_VIEW: "logs.view",
  LOGS_EXPORT: "logs.export",
  MAINTENANCE_MANAGE: "maintenance.manage",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_DEFINITIONS: Array<{
  key: PermissionKey;
  label: string;
  group: string;
}> = [
  { key: PERMISSIONS.DASHBOARD_VIEW, label: "Lihat Dashboard", group: "dashboard" },
  { key: PERMISSIONS.PROJECTS_READ, label: "Lihat Proyek", group: "projects" },
  { key: PERMISSIONS.PROJECTS_WRITE, label: "Buat & Edit Proyek", group: "projects" },
  { key: PERMISSIONS.PROJECTS_PUBLISH, label: "Publish & Jadwalkan Proyek", group: "projects" },
  { key: PERMISSIONS.PROJECTS_DELETE, label: "Hapus Permanen Proyek", group: "projects" },
  { key: PERMISSIONS.ARTICLES_READ, label: "Lihat Artikel", group: "articles" },
  { key: PERMISSIONS.ARTICLES_WRITE, label: "Buat & Edit Artikel", group: "articles" },
  { key: PERMISSIONS.ARTICLES_PUBLISH, label: "Publish & Jadwalkan Artikel", group: "articles" },
  { key: PERMISSIONS.ARTICLES_DELETE, label: "Hapus Permanen Artikel", group: "articles" },
  { key: PERMISSIONS.PAGES_MANAGE, label: "Kelola Halaman & Section", group: "pages" },
  { key: PERMISSIONS.PAGES_CUSTOM_HTML, label: "Edit Blok HTML Aman", group: "pages" },
  { key: PERMISSIONS.SETTINGS_MANAGE, label: "Pengaturan Situs", group: "settings" },
  { key: PERMISSIONS.ADMINS_MANAGE, label: "Kelola Admin & Hak Akses", group: "admins" },
  { key: PERMISSIONS.LOGS_VIEW, label: "Lihat Log & Audit", group: "logs" },
  { key: PERMISSIONS.LOGS_EXPORT, label: "Ekspor Log CSV/JSON", group: "logs" },
  { key: PERMISSIONS.MAINTENANCE_MANAGE, label: "Kelola Mode Maintenance", group: "system" },
];

export const SUPERADMIN_LOCKED_PERMISSIONS: PermissionKey[] =
  Object.values(PERMISSIONS);

export const ROLE_DEFAULT_PERMISSIONS: Record<RoleSlug, PermissionKey[]> = {
  superadmin: Object.values(PERMISSIONS),
  admin: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PROJECTS_READ,
    PERMISSIONS.PROJECTS_WRITE,
    PERMISSIONS.PROJECTS_PUBLISH,
    PERMISSIONS.ARTICLES_READ,
    PERMISSIONS.ARTICLES_WRITE,
    PERMISSIONS.ARTICLES_PUBLISH,
    PERMISSIONS.PAGES_MANAGE,
    PERMISSIONS.SETTINGS_MANAGE,
    PERMISSIONS.LOGS_VIEW,
    PERMISSIONS.MAINTENANCE_MANAGE,
  ],
  moderator: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PROJECTS_READ,
    PERMISSIONS.PROJECTS_WRITE,
    PERMISSIONS.PROJECTS_PUBLISH,
    PERMISSIONS.ARTICLES_READ,
    PERMISSIONS.ARTICLES_WRITE,
    PERMISSIONS.ARTICLES_PUBLISH,
    PERMISSIONS.PAGES_MANAGE,
    PERMISSIONS.LOGS_VIEW,
  ],
  editor: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PROJECTS_READ,
    PERMISSIONS.PROJECTS_WRITE,
    PERMISSIONS.ARTICLES_READ,
    PERMISSIONS.ARTICLES_WRITE,
  ],
};

export function hasPermission(
  grantedPermissions: readonly string[],
  required: PermissionKey
): boolean {
  return grantedPermissions.includes(required);
}

/**
 * Aturan transisi status konten berdasarkan ADR-005:
 * - Editor Konten: hanya boleh `draft` <-> `pending`
 * - Moderator: boleh review `pending`, ubah ke `draft`, `publish`, `schedule`, dan `trash` (serta restore dari `trash`)
 * - Superadmin: seluruh transisi
 */
export function canTransitionContentStatus(
  roleSlug: string,
  fromStatus: ContentStatus,
  toStatus: ContentStatus
): boolean {
  if (roleSlug === "superadmin") {
    return true;
  }

  if (roleSlug === "admin" || roleSlug === "moderator") {
    const allowedTargets: ContentStatus[] = [
      "draft",
      "pending",
      "schedule",
      "publish",
      "trash",
    ];
    return allowedTargets.includes(toStatus);
  }

  if (roleSlug === "editor") {
    if (fromStatus === "trash" || fromStatus === "publish") {
      return false;
    }
    return toStatus === "draft" || toStatus === "pending";
  }

  return false;
}

export function canHardDeleteContent(roleSlug: string): boolean {
  return roleSlug === "superadmin";
}
