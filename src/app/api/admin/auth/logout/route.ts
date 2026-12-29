import { NextResponse } from "next/server";
import { getRequestMeta, revokeCurrentSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit";

export async function POST() {
  const { ipAddress, userAgent } = await getRequestMeta();
  const userId = await revokeCurrentSession();

  if (userId) {
    await logAuditEvent({
      category: "auth",
      level: "info",
      module: "auth",
      action: "logout",
      details: "Admin keluar dari sesi aktif.",
      actorId: userId,
      targetType: "AdminUser",
      targetId: userId,
      ipAddress,
      userAgent,
    });
  }

  return NextResponse.json({ ok: true });
}
