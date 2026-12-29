import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { hashPassword } from "@/lib/auth/password";
import {
  getAdminSecurityPrefs,
  saveAdminSecurityPrefs,
} from "@/lib/auth/security-prefs";
import {
  updateAdminUserSchema,
  validateAdminModification,
} from "@/lib/cms/admin-users";
import { logAuditEvent } from "@/lib/audit";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.ADMINS_MANAGE)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = updateAdminUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data perubahan admin tidak valid." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [target, activeSuperadminCount] = await Promise.all([
    db.adminUser.findUnique({
      where: { id },
      include: { role: true },
    }),
    db.adminUser.count({
      where: { isActive: true, role: { slug: "superadmin" } },
    }),
  ]);

  if (!target) {
    return NextResponse.json({ error: "Akun admin tidak ditemukan." }, { status: 404 });
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  // Aksi khusus: Reset Kata Sandi
  if (parsed.data.action === "reset_password") {
    if (!parsed.data.newPassword || parsed.data.newPassword.length < 6) {
      return NextResponse.json(
        { error: "Kata sandi baru minimal 6 karakter." },
        { status: 400 }
      );
    }
    const passwordHash = await hashPassword(parsed.data.newPassword);
    await db.adminUser.update({
      where: { id: target.id },
      data: { passwordHash },
    });
    // Cabut sesi aktif akun target (kecuali sesi aktif milik actor sendiri)
    await db.adminSession.deleteMany({
      where: {
        userId: target.id,
        ...(target.id === admin.id ? { id: { not: admin.sessionId } } : {}),
      },
    });
    await logAuditEvent({
      category: "audit_admin",
      level: "security",
      module: "admins",
      action: "admin_password_reset",
      details: `Kata sandi akun @${target.username} direset oleh @${admin.username}.`,
      actorId: admin.id,
      targetType: "AdminUser",
      targetId: target.id,
      ipAddress,
      userAgent,
    });
    return NextResponse.json({
      ok: true,
      message: `Kata sandi @${target.username} berhasil direset.`,
    });
  }

  // Aksi khusus: Reset SSO (Google & GitHub)
  if (parsed.data.action === "reset_sso") {
    const prefs = await getAdminSecurityPrefs(target.id);
    await saveAdminSecurityPrefs(target.id, {
      ...prefs,
      ssoGoogleEnabled: false,
      ssoGoogleEmail: null,
      ssoGithubEnabled: false,
      ssoGithubUsername: null,
    });
    await logAuditEvent({
      category: "audit_admin",
      level: "security",
      module: "admins",
      action: "admin_sso_reset",
      details: `Pengaturan SSO (Google & GitHub) akun @${target.username} direset oleh @${admin.username}.`,
      actorId: admin.id,
      targetType: "AdminUser",
      targetId: target.id,
      ipAddress,
      userAgent,
    });
    return NextResponse.json({
      ok: true,
      message: `Tautan SSO (Google & GitHub) @${target.username} berhasil direset.`,
    });
  }

  // Aksi khusus: Reset 2FA (TOTP & Backup Codes)
  if (parsed.data.action === "reset_2fa") {
    const prefs = await getAdminSecurityPrefs(target.id);
    await saveAdminSecurityPrefs(target.id, {
      ...prefs,
      twoFactorEnabled: false,
      twoFactorSecretEnc: null,
      twoFactorBackupHashes: [],
    });
    await logAuditEvent({
      category: "audit_admin",
      level: "security",
      module: "admins",
      action: "admin_2fa_reset",
      details: `Autentikasi 2FA akun @${target.username} direset oleh @${admin.username}.`,
      actorId: admin.id,
      targetType: "AdminUser",
      targetId: target.id,
      ipAddress,
      userAgent,
    });
    return NextResponse.json({
      ok: true,
      message: `Pengaturan 2FA @${target.username} berhasil direset.`,
    });
  }

  const guard = validateAdminModification({
    actorId: admin.id,
    targetId: target.id,
    targetCurrentRoleSlug: target.role.slug,
    targetCurrentActive: target.isActive,
    nextRoleSlug: parsed.data.roleSlug,
    nextActive: parsed.data.isActive,
    activeSuperadminCount,
  });

  if (!guard.allowed) {
    return NextResponse.json({ error: guard.error }, { status: 400 });
  }

  let nextRoleId = target.roleId;
  if (parsed.data.roleSlug && parsed.data.roleSlug !== target.role.slug) {
    const newRole = await db.role.findUnique({
      where: { slug: parsed.data.roleSlug },
    });
    if (!newRole) {
      return NextResponse.json({ error: "Peran tidak ditemukan." }, { status: 400 });
    }
    nextRoleId = newRole.id;
  }

  const updated = await db.adminUser.update({
    where: { id },
    data: {
      roleId: nextRoleId,
      ...(parsed.data.isActive !== undefined
        ? { isActive: parsed.data.isActive }
        : {}),
    },
    include: { role: { select: { slug: true, name: true } } },
  });

  // Jika dinonaktifkan, cabut seluruh sesi aktif akun tersebut
  if (parsed.data.isActive === false) {
    await db.adminSession.deleteMany({ where: { userId: id } });
  }

  await logAuditEvent({
    category: "audit_admin",
    level: "security",
    module: "admins",
    action: "admin_updated",
    details: `Akun @${updated.username} diperbarui (peran: ${updated.role.name}, aktif: ${updated.isActive}).`,
    actorId: admin.id,
    targetType: "AdminUser",
    targetId: updated.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true });
}
