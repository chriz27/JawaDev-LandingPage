import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { updateProfileSchema } from "@/lib/auth/validation";
import { logAuditEvent } from "@/lib/audit";

export async function PATCH(request: Request) {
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

  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data profil tidak valid." },
      { status: 400 }
    );
  }

  const db = getDb();
  const conflict = await db.adminUser.findFirst({
    where: {
      id: { not: admin.id },
      OR: [{ username: parsed.data.username }, { email: parsed.data.email }],
    },
    select: { id: true, username: true, email: true },
  });

  if (conflict) {
    return NextResponse.json(
      { error: "Username atau email sudah digunakan oleh akun admin lain." },
      { status: 409 }
    );
  }

  const updated = await db.adminUser.update({
    where: { id: admin.id },
    data: {
      name: parsed.data.name,
      username: parsed.data.username,
      email: parsed.data.email,
      bio: parsed.data.bio || null,
      ...(parsed.data.avatarUrl !== undefined
        ? { avatarUrl: parsed.data.avatarUrl || null }
        : {}),
    },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      bio: true,
      avatarUrl: true,
    },
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "info",
    module: "profile",
    action: "profile_updated",
    details: `Profil admin diperbarui (@${updated.username})`,
    actorId: admin.id,
    targetType: "AdminUser",
    targetId: admin.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true, profile: updated });
}
