import { NextResponse } from "next/server";
import { appEnv } from "@/lib/env";
import {
  promoteScheduledContent,
  verifyCronSecret,
} from "@/lib/cms/publishing";

export async function GET(request: Request) {
  if (!appEnv.DATABASE_URL) {
    return NextResponse.json(
      { error: "DATABASE_URL belum dikonfigurasi." },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get("authorization");
  if (!verifyCronSecret(authHeader, process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await promoteScheduledContent(new Date(), null);
  return NextResponse.json({
    ok: true,
    ...result,
    executedAt: new Date().toISOString(),
  });
}
