import { NextResponse } from "next/server";
import { appEnv } from "@/lib/env";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: appEnv.NEXT_PUBLIC_APP_NAME,
    environment: appEnv.NODE_ENV,
    timezone: appEnv.APP_TIMEZONE,
    databaseConfigured: Boolean(appEnv.DATABASE_URL),
    storageDriver: appEnv.MEDIA_STORAGE_DRIVER,
    timestamp: new Date().toISOString(),
  });
}
