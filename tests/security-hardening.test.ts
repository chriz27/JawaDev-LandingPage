import { describe, expect, it } from "vitest";
import { isAllowedAdminOrigin } from "@/lib/security/origin";
import {
  consumePublicRateLimit,
  resetPublicRateLimitStore,
} from "@/lib/security/public-rate-limit";

describe("Fase 8 — Hardening CSRF Same-Origin Guard", () => {
  it("mengizinkan request same-origin dan request non-browser tanpa header Origin/Referer", () => {
    expect(
      isAllowedAdminOrigin({
        origin: null,
        host: "jawadev.vercel.app",
      })
    ).toBe(true);

    expect(
      isAllowedAdminOrigin({
        origin: "https://jawadev.vercel.app",
        host: "jawadev.vercel.app",
      })
    ).toBe(true);

    expect(
      isAllowedAdminOrigin({
        origin: "http://localhost:3000",
        host: "localhost:3000",
      })
    ).toBe(true);

    expect(
      isAllowedAdminOrigin({
        origin: "https://contoh-quick.trycloudflare.com",
        host: "localhost:3000",
        forwardedHost: "contoh-quick.trycloudflare.com",
      })
    ).toBe(true);

    expect(
      isAllowedAdminOrigin({
        origin: null,
        referer: "https://jawadev.vercel.app/admin/settings",
        secFetchSite: "same-origin",
        host: "jawadev.vercel.app",
      })
    ).toBe(true);
  });

  it("menolak request lintas-origin, Sec-Fetch-Site cross-site, atau Referer asing (potensi CSRF)", () => {
    expect(
      isAllowedAdminOrigin({
        origin: "https://evil-site.example",
        host: "jawadev.vercel.app",
        appUrl: "https://jawadev.vercel.app",
      })
    ).toBe(false);

    expect(
      isAllowedAdminOrigin({
        origin: "not-a-valid-url",
        host: "jawadev.vercel.app",
      })
    ).toBe(false);

    expect(
      isAllowedAdminOrigin({
        origin: null,
        secFetchSite: "cross-site",
        host: "jawadev.vercel.app",
      })
    ).toBe(false);

    expect(
      isAllowedAdminOrigin({
        origin: null,
        referer: "https://evil-site.example/phish",
        host: "jawadev.vercel.app",
      })
    ).toBe(false);
  });

  it("membatasi spam pada endpoint publik via sliding-window rate limiter", () => {
    resetPublicRateLimitStore();
    const baseNow = 1_700_000_000_000;
    expect(
      consumePublicRateLimit({
        key: "fav:203.0.113.5",
        maxRequests: 2,
        windowMs: 60_000,
        now: baseNow,
      }).allowed
    ).toBe(true);
    expect(
      consumePublicRateLimit({
        key: "fav:203.0.113.5",
        maxRequests: 2,
        windowMs: 60_000,
        now: baseNow + 1000,
      }).allowed
    ).toBe(true);
    const blocked = consumePublicRateLimit({
      key: "fav:203.0.113.5",
      maxRequests: 2,
      windowMs: 60_000,
      now: baseNow + 2000,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Setelah window berlalu, kembali diizinkan
    expect(
      consumePublicRateLimit({
        key: "fav:203.0.113.5",
        maxRequests: 2,
        windowMs: 60_000,
        now: baseNow + 61_000,
      }).allowed
    ).toBe(true);
  });
});
