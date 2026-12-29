import { NextResponse } from "next/server";
import { getRequestMeta } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";
import { buildPublicVisibilityWhere } from "@/lib/public/queries";
import { favoriteSchema } from "@/lib/public/validation";
import { consumePublicRateLimit } from "@/lib/security/public-rate-limit";

export async function POST(request: Request) {
  if (!appEnv.DATABASE_URL) {
    return NextResponse.json(
      { error: "Database belum terhubung." },
      { status: 503 }
    );
  }

  const { ipAddress } = await getRequestMeta();
  const limit = consumePublicRateLimit({
    key: `fav:${ipAddress}`,
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan favorit. Coba lagi sebentar." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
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

  const parsed = favoriteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parameter favorit tidak valid." },
      { status: 400 }
    );
  }

  const db = getDb();
  const visibility = buildPublicVisibilityWhere();

  if (parsed.data.targetType === "project") {
    const project = await db.project.findFirst({
      where: { id: parsed.data.targetId, ...visibility },
      select: { id: true, favoritesCount: true },
    });
    if (!project) {
      return NextResponse.json({ error: "Proyek tidak ditemukan." }, { status: 404 });
    }

    if (parsed.data.action === "add") {
      const updated = await db.project.update({
        where: { id: project.id },
        data: { favoritesCount: { increment: 1 } },
        select: { favoritesCount: true },
      });
      return NextResponse.json({ ok: true, count: updated.favoritesCount });
    }

    await db.project.updateMany({
      where: { id: project.id, favoritesCount: { gt: 0 } },
      data: { favoritesCount: { decrement: 1 } },
    });
    const refreshed = await db.project.findUnique({
      where: { id: project.id },
      select: { favoritesCount: true },
    });
    return NextResponse.json({
      ok: true,
      count: refreshed?.favoritesCount ?? 0,
    });
  }

  const article = await db.article.findFirst({
    where: { id: parsed.data.targetId, ...visibility },
    select: { id: true, favoritesCount: true },
  });
  if (!article) {
    return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
  }

  if (parsed.data.action === "add") {
    const updated = await db.article.update({
      where: { id: article.id },
      data: { favoritesCount: { increment: 1 } },
      select: { favoritesCount: true },
    });
    return NextResponse.json({ ok: true, count: updated.favoritesCount });
  }

  await db.article.updateMany({
    where: { id: article.id, favoritesCount: { gt: 0 } },
    data: { favoritesCount: { decrement: 1 } },
  });
  const refreshed = await db.article.findUnique({
    where: { id: article.id },
    select: { favoritesCount: true },
  });
  return NextResponse.json({
    ok: true,
    count: refreshed?.favoritesCount ?? 0,
  });
}
