import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";

export interface MaintenanceState {
  enabled: boolean;
  message: string;
}

const DEFAULT_MESSAGE =
  "Website JawaDev sedang menjalani pemeliharaan terjadwal untuk peningkatan kualitas. Silakan kembali beberapa saat lagi.";

export async function getMaintenanceState(): Promise<MaintenanceState> {
  if (!appEnv.DATABASE_URL) {
    return { enabled: false, message: DEFAULT_MESSAGE };
  }

  try {
    const db = getDb();
    const rows = await db.systemSetting.findMany({
      where: {
        key: { in: ["maintenance_mode", "maintenance_message"] },
      },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      enabled: map.get("maintenance_mode") === "true",
      message: map.get("maintenance_message") || DEFAULT_MESSAGE,
    };
  } catch {
    return { enabled: false, message: DEFAULT_MESSAGE };
  }
}
