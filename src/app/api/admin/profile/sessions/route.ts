import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  getCurrentAdmin,
  getRequestMeta,
  revokeOtherSessions,
} from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";

const revokeSchema = z.object({
  mode: z.enum(["others", "single"]).default("others"),
  sessionId: z.string().min(1).optional(),
});

export async function DELETE(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }

  let body: unknown = { mode: "others" };
  try {
    body = await request.json();
  } catch {
    // Default ke mode "others" jika body kosong
  }

  const parsed = revokeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Permintaan pencabutan sesi tidak valid." },
      { status: 400 }
    );
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  if (parsed.data.mode === "single") {
    if (!parsed.data.sessionId || parsed.data.sessionId === admin.sessionId) {
      return NextResponse.json(
        { error: "Tidak dapat memutus sesi perangkat yang sedang dipakai di sini. Gunakan tombol Keluar Sesi." },
        { status: 400 }
      );
    }

    const db = getDb();
    const deleted = await db.adminSession.deleteMany({
      where: {
        id: parsed.data.sessionId,
        userId: admin.id,
      },
    });

    if (deleted.count === 0) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan." },
        { status: 404 }
      );
    }

    await logAuditEvent({
      category: "auth",
      level: "security",
      module: "profile",
      action: "session_revoked",
      details: `Sesi perangkat lain dicabut oleh @${admin.username}.`,
      actorId: admin.id,
      targetType: "AdminSession",
      targetId: parsed.data.sessionId,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ ok: true, revokedCount: 1 });
  }

  const count = await revokeOtherSessions(admin.id, admin.sessionId);

  await logAuditEvent({
    category: "auth",
    level: "security",
    module: "profile",
    action: "other_sessions_revoked",
    details: `${count} sesi perangkat lain dicabut oleh @${admin.username}.`,
    actorId: admin.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true, revokedCount: count });
}
