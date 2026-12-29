import crypto from "crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";
import { hasPermission, type PermissionKey } from "@/lib/auth/permissions";
import { getAdminSecurityPrefs } from "@/lib/auth/security-prefs";

export const SESSION_COOKIE_NAME = "jawadev_admin_session";

export interface AuthenticatedAdmin {
  sessionId: string;
  id: string;
  name: string;
  username: string;
  email: string;
  bio: string | null;
  avatarUrl: string | null;
  roleSlug: string;
  roleName: string;
  permissions: string[];
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export async function getRequestMeta(): Promise<{
  ipAddress: string;
  userAgent: string;
}> {
  const hdrs = await headers();
  // Prioritaskan header IP dari edge/proxy tepercaya (Vercel / Cloudflare) sebelum x-forwarded-for
  const vercelIp = hdrs.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const cfIp = hdrs.get("cf-connecting-ip")?.trim();
  const realIp = hdrs.get("x-real-ip")?.trim();
  const forwarded = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ipAddress = vercelIp || cfIp || realIp || forwarded || "127.0.0.1";
  const userAgent = hdrs.get("user-agent") || "Unknown Client";
  return { ipAddress, userAgent };
}

export async function createAdminSession(userId: string): Promise<{
  sessionId: string;
  expiresAt: Date;
}> {
  const db = getDb();
  const { ipAddress, userAgent } = await getRequestMeta();
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(
    Date.now() + appEnv.SESSION_TTL_HOURS * 60 * 60 * 1000
  );

  // Jika akun mengaktifkan mode "Hanya 1 sesi aktif", cabut sesi lama sebelum membuat sesi baru
  const securityPrefs = await getAdminSecurityPrefs(userId);
  if (securityPrefs.singleSessionOnly) {
    await db.adminSession.deleteMany({
      where: { userId },
    });
  }

  const session = await db.adminSession.create({
    data: {
      tokenHash,
      userId,
      ipAddress,
      userAgent: userAgent.slice(0, 255),
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return { sessionId: session.id, expiresAt };
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export const getCurrentAdmin = cache(async (): Promise<AuthenticatedAdmin | null> => {
  if (!appEnv.DATABASE_URL) {
    return null;
  }

  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }

  try {
    const db = getDb();
    const tokenHash = hashSessionToken(rawToken);
    const session = await db.adminSession.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        expiresAt: true,
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            bio: true,
            avatarUrl: true,
            isActive: true,
            role: {
              select: {
                slug: true,
                name: true,
                permissions: {
                  select: {
                    permission: {
                      select: { key: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!session || session.expiresAt < new Date() || !session.user.isActive) {
      return null;
    }

    return {
      sessionId: session.id,
      id: session.user.id,
      name: session.user.name,
      username: session.user.username,
      email: session.user.email,
      bio: session.user.bio,
      avatarUrl: session.user.avatarUrl,
      roleSlug: session.user.role.slug,
      roleName: session.user.role.name,
      permissions: session.user.role.permissions.map((rp) => rp.permission.key),
    };
  } catch {
    return null;
  }
});

export async function requireAdmin(
  requiredPermission?: PermissionKey
): Promise<AuthenticatedAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/meadmin");
  }
  if (requiredPermission && !hasPermission(admin.permissions, requiredPermission)) {
    redirect("/admin?error=forbidden");
  }
  return admin;
}

export async function revokeCurrentSession(): Promise<string | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  await clearSessionCookie();

  if (!rawToken || !appEnv.DATABASE_URL) {
    return null;
  }

  try {
    const db = getDb();
    const tokenHash = hashSessionToken(rawToken);
    const existing = await db.adminSession.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true },
    });
    if (existing) {
      await db.adminSession.delete({ where: { id: existing.id } });
      return existing.userId;
    }
  } catch {
    // Abaikan jika sesi sudah terhapus
  }
  return null;
}

export async function revokeOtherSessions(
  userId: string,
  keepSessionId: string
): Promise<number> {
  const db = getDb();
  const result = await db.adminSession.deleteMany({
    where: {
      userId,
      id: { not: keepSessionId },
    },
  });
  return result.count;
}
