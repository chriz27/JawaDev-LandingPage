import { NextResponse } from "next/server";
import { getStorageHealthStatus } from "@/lib/cms/media-storage";
import { appEnv } from "@/lib/env";

export async function GET() {
  const storage = getStorageHealthStatus();
  return NextResponse.json({
    status: "ok",
    app: appEnv.NEXT_PUBLIC_APP_NAME,
    environment: appEnv.NODE_ENV,
    timezone: appEnv.APP_TIMEZONE,
    databaseConfigured: Boolean(appEnv.DATABASE_URL),
    storageDriver: storage.driver,
    storageConfigured: storage.configured,
    storageNote: storage.note,
    timestamp: new Date().toISOString(),
  });
}
