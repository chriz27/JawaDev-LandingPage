import { AdminPanelShell } from "@/components/admin/AdminPanelShell";
import { AdminUsersManager } from "@/components/admin/AdminUsersManager";
import {
  RolePermissionsMatrix,
  type RolePermissionEntry,
} from "@/components/admin/RolePermissionsMatrix";
import {
  PERMISSIONS,
  ROLE_DEFAULT_PERMISSIONS,
  type RoleSlug,
} from "@/lib/auth/permissions";
import type { AdminSecurityPrefs } from "@/lib/auth/security-prefs";
import { requireAdmin } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const admin = await requireAdmin(PERMISSIONS.ADMINS_MANAGE);
  const db = getDb();

  let [users, roles] = await Promise.all([
    db.adminUser.findMany({
      orderBy: { createdAt: "asc" },
      include: { role: { select: { slug: true, name: true } } },
    }),
    db.role.findMany({
      where: { slug: { in: ["superadmin", "admin", "moderator", "editor"] } },
      include: {
        permissions: {
          include: { permission: { select: { key: true } } },
        },
      },
    }),
  ]);

  // Pastikan peran "admin" & "editor" tersedia di database hanya bila benar-benar belum ada
  const existingSlugs = new Set(roles.map((r) => r.slug));
  const ensureRoles: Array<{
    slug: RoleSlug;
    name: string;
    description: string;
  }> = [
    {
      slug: "admin",
      name: "Admin",
      description:
        "Mengelola proyek, artikel, halaman, pengaturan situs, log, dan mode maintenance.",
    },
    {
      slug: "editor",
      name: "Editor Konten",
      description:
        "Menulis dan menyunting draf proyek serta artikel tanpa hak publikasi langsung.",
    },
  ];

  let seededMissingRole = false;
  for (const roleDef of ensureRoles) {
    if (!existingSlugs.has(roleDef.slug)) {
      const createdRole = await db.role.create({
        data: {
          slug: roleDef.slug,
          name: roleDef.name,
          description: roleDef.description,
        },
      });
      const perms = await db.permission.findMany({
        where: { key: { in: ROLE_DEFAULT_PERMISSIONS[roleDef.slug] } },
        select: { id: true },
      });
      if (perms.length > 0) {
        await db.rolePermission.createMany({
          data: perms.map((p) => ({
            roleId: createdRole.id,
            permissionId: p.id,
          })),
          skipDuplicates: true,
        });
      }
      seededMissingRole = true;
    }
  }

  if (seededMissingRole) {
    [users, roles] = await Promise.all([
      db.adminUser.findMany({
        orderBy: { createdAt: "asc" },
        include: { role: { select: { slug: true, name: true } } },
      }),
      db.role.findMany({
        where: { slug: { in: ["superadmin", "admin", "moderator", "editor"] } },
        include: {
          permissions: {
            include: { permission: { select: { key: true } } },
          },
        },
      }),
    ]);
  }

  // Ambil preferensi keamanan seluruh admin dalam 1 query batch (menghindari N+1 query)
  const prefRows =
    users.length > 0
      ? await db.systemSetting.findMany({
          where: {
            key: { in: users.map((u) => `admin_security:${u.id}`) },
          },
        })
      : [];
  const prefsByUserId = new Map<string, Partial<AdminSecurityPrefs>>();
  for (const row of prefRows) {
    const userId = row.key.replace(/^admin_security:/, "");
    try {
      prefsByUserId.set(userId, JSON.parse(row.value) as Partial<AdminSecurityPrefs>);
    } catch {
      // Abaikan JSON rusak
    }
  }

  const roleOrder: RoleSlug[] = ["superadmin", "admin", "moderator", "editor"];
  const orderedRoles: RolePermissionEntry[] = roleOrder
    .map((slug) => roles.find((r) => r.slug === slug))
    .filter((r): r is NonNullable<typeof r> => Boolean(r))
    .map((r) => ({
      slug: r.slug as RoleSlug,
      name: r.name,
      description: r.description ?? "",
      permissionKeys: r.permissions.map((rp) => rp.permission.key),
    }));

  return (
    <AdminPanelShell
      admin={admin}
      activeNav="users"
      title="Kelola Admin & Hak Akses"
      badge={`${users.length} akun`}
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <AdminUsersManager
          currentAdminId={admin.id}
          initialUsers={users.map((u) => {
            const prefs = prefsByUserId.get(u.id);
            return {
              id: u.id,
              name: u.name,
              username: u.username,
              email: u.email,
              isActive: u.isActive,
              roleSlug: u.role.slug,
              roleName: u.role.name,
              lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
              hasSso: Boolean(
                prefs?.ssoGoogleEnabled || prefs?.ssoGithubEnabled
              ),
              has2fa: Boolean(prefs?.twoFactorEnabled),
            };
          })}
        />

        <RolePermissionsMatrix
          isSuperadmin={admin.roleSlug === "superadmin"}
          initialRoles={orderedRoles}
        />
      </div>
    </AdminPanelShell>
  );
}
