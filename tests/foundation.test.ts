import { describe, expect, it } from "vitest";
import { BRAND_COLORS, PROJECT_STATUS_TOKENS } from "@/lib/design-tokens";
import { parseEnv } from "@/lib/env";

describe("Fase 1 — Fondasi Design Tokens & Environment", () => {
  it("memiliki token warna brand sesuai jawadev_design_system.md", () => {
    expect(BRAND_COLORS.jawaNavy).toBe("#0A1F44");
    expect(BRAND_COLORS.aryaCobalt).toBe("#1D63ED");
  });

  it("memiliki keempat status proyek semantik yang lengkap", () => {
    expect(Object.keys(PROJECT_STATUS_TOKENS)).toEqual([
      "rilis",
      "progres",
      "update",
      "plan",
    ]);
    expect(PROJECT_STATUS_TOKENS.rilis.color).toBe("#0F766E");
    expect(PROJECT_STATUS_TOKENS.progres.color).toBe("#B45309");
    expect(PROJECT_STATUS_TOKENS.update.color).toBe("#1D4ED8");
    expect(PROJECT_STATUS_TOKENS.plan.color).toBe("#334155");
  });

  it("menggunakan default aman saat environment opsional belum diisi", () => {
    const parsed = parseEnv({});
    expect(parsed.NEXT_PUBLIC_APP_NAME).toBe("JawaDev");
    expect(parsed.MEDIA_STORAGE_DRIVER).toBe("local");
    expect(parsed.MEDIA_MAX_UPLOAD_MB).toBe(2);
    expect(parsed.AUDIT_LOG_RETENTION_DAYS).toBe(90);
  });

  it("menolak nilai MEDIA_STORAGE_DRIVER yang tidak valid", () => {
    expect(() =>
      parseEnv({ MEDIA_STORAGE_DRIVER: "invalid_driver" })
    ).toThrow();
  });
});
