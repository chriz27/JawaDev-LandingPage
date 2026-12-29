import { describe, expect, it } from "vitest";
import {
  aggregateAnalyticsBuckets,
  analyticsPayloadSchema,
  buildVisitorHash,
} from "@/lib/analytics/tracker";

describe("Fase 7 — Analitik Pengunjung Anonim & Agregasi", () => {
  it("menghasilkan visitor hash anonim harian tanpa menyimpan IP mentah", () => {
    const hash1 = buildVisitorHash("192.168.1.10", "Mozilla/5.0", "2026-12-26");
    const hash2 = buildVisitorHash("192.168.1.10", "Mozilla/5.0", "2026-12-26");
    const hashNextDay = buildVisitorHash("192.168.1.10", "Mozilla/5.0", "2026-12-27");

    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(hashNextDay);
    expect(hash1).not.toContain("192.168");
    expect(hash1.length).toBe(32);
  });

  it("hanya menerima path halaman publik dan menolak path /admin atau /api", () => {
    expect(
      analyticsPayloadSchema.safeParse({ path: "/blog/nextjs", targetType: "article" })
        .success
    ).toBe(true);
    expect(
      analyticsPayloadSchema.safeParse({ path: "/admin/logs", targetType: "page" })
        .success
    ).toBe(false);
    expect(
      analyticsPayloadSchema.safeParse({ path: "/api/health", targetType: "page" })
        .success
    ).toBe(false);
  });

  it("mengelompokkan event ke bucket Harian (7), Mingguan (4), dan Bulanan (6)", () => {
    const now = new Date("2026-12-26T12:00:00Z");
    const events = [
      new Date("2026-12-26T09:00:00Z"),
      new Date("2026-12-26T10:00:00Z"),
      new Date("2026-12-25T10:00:00Z"),
    ];

    const daily = aggregateAnalyticsBuckets(events, "daily", now);
    expect(daily).toHaveLength(7);
    expect(daily.reduce((sum, b) => sum + b.count, 0)).toBe(3);

    const weekly = aggregateAnalyticsBuckets(events, "weekly", now);
    expect(weekly).toHaveLength(4);
    expect(weekly[3].count).toBe(3);

    const monthly = aggregateAnalyticsBuckets(events, "monthly", now);
    expect(monthly).toHaveLength(6);
    expect(monthly[5].count).toBe(3);
  });
});
