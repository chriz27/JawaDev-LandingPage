import { NextResponse } from "next/server";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import {
  PERMISSIONS,
  ROLE_DEFAULT_PERMISSIONS,
  type PermissionKey,
  type RoleSlug,
} from "@/lib/auth/permissions";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

const VALID_ROLE_SLUGS: RoleSlug[] = [
  "superadmin",
  "admin",
  "moderator",
  "editor",
];
const ALL_PERMISSION_KEYS = new Set<string>(Object.values(PERMISSIONS));

const updateRolePermissionsSchema = z.object({
  permissionKeys: z.array(z.string()).max(50).optional(),
  resetToDefault: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (admin.roleSlug !== "superadmin") {
    return NextResponse.json(
      { error: "Hanya Superadmin yang dapat mengubah matriks hak akses peran." },
      { status: 403 }
    );
  }

  const { slug } = await context.params;
  if (!VALID_ROLE_SLUGS.includes(slug as RoleSlug)) {
    return NextResponse.json(
      { error: "Peran tidak valid." },
      { status: 400 }
    );
  }
  const roleSlug = slug as RoleSlug;

  if (roleSlug === "superadmin") {
    return NextResponse.json(
      {
        error:
          "Hak akses Superadmin bersifat permanen (seluruh izin selalu aktif).",
      },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = updateRolePermissionsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Daftar hak akses tidak valid." },
      { status: 400 }
    );
  }

  let nextKeys: PermissionKey[];
  if (parsed.data.resetToDefault) {
    nextKeys = [...ROLE_DEFAULT_PERMISSIONS[roleSlug]];
  } else {
    const filtered = (parsed.data.permissionKeys ?? []).filter((k) =>
      ALL_PERMISSION_KEYS.has(k)
    ) as PermissionKey[];
    nextKeys = Array.from(new Set(filtered));
  }

  const db = getDb();
  const [role, allPerms] = await Promise.all([
    db.role.findUnique({ where: { slug: roleSlug } }),
    db.permission.findMany(),
  ]);

  if (!role) {
    return NextResponse.json(
      { error: `Peran "${roleSlug}" belum terdaftar di database.` },
      { status: 404 }
    );
  }

  const permIdByKey = new Map(allPerms.map((p) => [p.key, p.id]));
  const targetPermIds = nextKeys
    .map((k) => permIdByKey.get(k))
    .filter((id): id is string => Boolean(id));

  await db.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({
      where: { roleId: role.id },
    });
    if (targetPermIds.length > 0) {
      await tx.rolePermission.createMany({
        data: targetPermIds.map((permissionId) => ({
          roleId: role.id,
          permissionId,
        })),
        skipDuplicates: true,
      });
    }
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "security",
    module: "admins",
    action: "role_permissions_updated",
    details: `Hak akses peran ${role.name} (${role.slug}) diperbarui oleh @${admin.username} (${nextKeys.length} izin aktif${parsed.data.resetToDefault ? ", reset default" : ""}).`,
    actorId: admin.id,
    targetType: "Role",
    targetId: role.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({
    ok: true,
    roleSlug,
    permissionKeys: nextKeys,
  });
}
