import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { hashPassword } from "@/lib/auth/password";
import { createAdminUserSchema } from "@/lib/cms/admin-users";
import { logAuditEvent } from "@/lib/audit";

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.ADMINS_MANAGE)) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin menambahkan admin." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = createAdminUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data admin tidak valid." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [role, conflict] = await Promise.all([
    db.role.findUnique({ where: { slug: parsed.data.roleSlug } }),
    db.adminUser.findFirst({
      where: {
        OR: [{ username: parsed.data.username }, { email: parsed.data.email }],
      },
      select: { id: true },
    }),
  ]);

  if (!role) {
    return NextResponse.json({ error: "Peran tidak ditemukan." }, { status: 400 });
  }
  if (conflict) {
    return NextResponse.json(
      { error: "Username atau email sudah terdaftar." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const created = await db.adminUser.create({
    data: {
      name: parsed.data.name,
      username: parsed.data.username,
      email: parsed.data.email,
      passwordHash,
      roleId: role.id,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      isActive: true,
      role: { select: { slug: true, name: true } },
    },
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "security",
    module: "admins",
    action: "admin_created",
    details: `Akun admin baru @${created.username} dibuat dengan peran ${created.role.name}.`,
    actorId: admin.id,
    targetType: "AdminUser",
    targetId: created.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true, user: created }, { status: 201 });
}
