import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  createAdminSession,
  getCurrentAdmin,
  getRequestMeta,
  revokeOtherSessions,
} from "@/lib/auth/session";
import { changePasswordSchema } from "@/lib/auth/validation";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { logAuditEvent } from "@/lib/audit";

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Data kata sandi tidak valid.",
      },
      { status: 400 }
    );
  }

  const db = getDb();
  const user = await db.adminUser.findUnique({
    where: { id: admin.id },
    select: { id: true, passwordHash: true, username: true },
  });

  if (!user) {
    return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
  }

  const validCurrent = await verifyPassword(
    parsed.data.currentPassword,
    user.passwordHash
  );
  if (!validCurrent) {
    return NextResponse.json(
      { error: "Kata sandi saat ini tidak sesuai." },
      { status: 400 }
    );
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  await db.adminUser.update({
    where: { id: user.id },
    data: { passwordHash: newHash },
  });

  // Rotasi sesi saat ini dan cabut sesi perangkat lain demi keamanan
  const rotated = await createAdminSession(user.id);
  await revokeOtherSessions(user.id, rotated.sessionId);

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "auth",
    level: "security",
    module: "profile",
    action: "password_changed",
    details: `Kata sandi akun @${user.username} diperbarui dan sesi lain dicabut.`,
    actorId: user.id,
    targetType: "AdminUser",
    targetId: user.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({
    ok: true,
    message: "Kata sandi berhasil diperbarui dan sesi perangkat lain dicabut.",
  });
}
