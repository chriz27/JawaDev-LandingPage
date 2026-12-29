import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";
import { getRequestMeta } from "@/lib/auth/session";
import {
  analyticsPayloadSchema,
  buildVisitorHash,
} from "@/lib/analytics/tracker";
import { consumePublicRateLimit } from "@/lib/security/public-rate-limit";

const BOT_PATTERN = /bot|crawler|spider|headless|lighthouse/i;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const parsed = analyticsPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid analytics path" }, { status: 400 });
  }

  if (!appEnv.DATABASE_URL) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const { ipAddress, userAgent } = await getRequestMeta();
  if (BOT_PATTERN.test(userAgent)) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const limit = consumePublicRateLimit({
    key: `pv:${ipAddress}`,
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const startOfDay = new Date(`${todayIso}T00:00:00.000Z`);
  const visitorHash = buildVisitorHash(ipAddress, userAgent, todayIso);

  try {
    const db = getDb();
    // Deduplikasi 1 kunjungan unik per path per hari per visitorHash
    const alreadyRecorded = await db.analyticsEvent.findFirst({
      where: {
        visitorHash,
        path: parsed.data.path,
        createdAt: { gte: startOfDay },
      },
      select: { id: true },
    });

    if (!alreadyRecorded) {
      await db.analyticsEvent.create({
        data: {
          eventType: "page_view",
          targetType: parsed.data.targetType,
          targetId: parsed.data.targetId ?? null,
          path: parsed.data.path,
          visitorHash,
        },
      });
    }
  } catch {
    // Jangan pernah mengganggu pengalaman pengunjung jika analitik gagal
  }

  return NextResponse.json({ ok: true });
}
