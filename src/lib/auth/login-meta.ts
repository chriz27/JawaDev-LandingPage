export type LoginDeviceType =
  | "mobile"
  | "tablet"
  | "desktop"
  | "bot"
  | "unknown";

export type LoginRiskLevel = "low" | "medium" | "high";

export type LoginFailureReason =
  | "captcha_invalid"
  | "rate_limited"
  | "user_not_found"
  | "account_inactive"
  | "invalid_password"
  | null;

export interface LoginSecurityMeta {
  schemaVersion: 1;
  timestampIso: string;
  identifierAttempted: string;
  captchaMode: "google" | "manual";
  captchaPassed: boolean;
  failureReason: LoginFailureReason;
  latencyMs: number;
  network: {
    ipAddress: string;
    forwardedChain: string | null;
    country: string | null;
    region: string | null;
    city: string | null;
    timezone: string | null;
    asn: string | null;
  };
  client: {
    deviceType: LoginDeviceType;
    os: string;
    browser: string;
    userAgent: string;
    acceptLanguage: string | null;
    secChUa: string | null;
    secChUaPlatform: string | null;
    secChUaMobile: string | null;
    secFetchSite: string | null;
    origin: string | null;
    refererPath: string | null;
  };
  detection: {
    recentFailedAttempts15m: number;
    isNewIpForUser: boolean | null;
    isNewDeviceForUser: boolean | null;
    riskScore: number;
    riskLevel: LoginRiskLevel;
    riskFlags: string[];
  };
}

function safeDecodeHeader(val: string | null): string | null {
  if (!val) return null;
  const trimmed = val.trim().slice(0, 120);
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

function safeRefererPath(referer: string | null): string | null {
  if (!referer) return null;
  try {
    const parsed = new URL(referer);
    return `${parsed.origin}${parsed.pathname}`.slice(0, 180);
  } catch {
    return referer.slice(0, 180);
  }
}

export function parseUserAgentSummary(ua: string): {
  deviceType: LoginDeviceType;
  os: string;
  browser: string;
} {
  const lower = ua.toLowerCase();

  // Bot / CLI / Automation detection
  if (
    !ua ||
    /(bot|crawler|spider|curl|wget|python-requests|httpclient|postman|insomnia|headless|playwright|puppeteer|selenium)/i.test(
      ua
    )
  ) {
    return {
      deviceType: "bot",
      os: "Unknown",
      browser: lower.includes("curl")
        ? "cURL"
        : lower.includes("python")
          ? "Python"
          : lower.includes("postman")
            ? "Postman"
            : "Automated/CLI",
    };
  }

  let deviceType: LoginDeviceType = "desktop";
  if (/(ipad|tablet|playbook|silk)/i.test(ua)) {
    deviceType = "tablet";
  } else if (/(mobi|iphone|ipod|android.*mobile|windows phone)/i.test(ua)) {
    deviceType = "mobile";
  } else if (/android/i.test(ua)) {
    deviceType = "tablet";
  }

  let os = "Unknown";
  if (/windows nt 10\.0/i.test(ua)) os = "Windows 10/11";
  else if (/windows/i.test(ua)) os = "Windows";
  else if (/android/i.test(ua)) os = "Android";
  else if (/(iphone|ipad|ipod)/i.test(ua)) os = "iOS";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let browser = "Unknown";
  if (/edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/opr\/|opera/i.test(ua)) browser = "Opera";
  else if (/chrome\//i.test(ua) && !/chromium/i.test(ua)) browser = "Chrome";
  else if (/firefox\//i.test(ua)) browser = "Firefox";
  else if (/safari\//i.test(ua) && !/chrome/i.test(ua)) browser = "Safari";

  return { deviceType, os, browser };
}

export function buildLoginSecurityMeta(params: {
  headers: Headers;
  ipAddress: string;
  userAgent: string;
  identifierAttempted: string;
  captchaMode: "google" | "manual";
  captchaPassed: boolean;
  failureReason: LoginFailureReason;
  recentFailedAttempts15m: number;
  isNewIpForUser: boolean | null;
  isNewDeviceForUser: boolean | null;
  startedAtMs: number;
}): LoginSecurityMeta {
  const { headers, ipAddress, userAgent } = params;
  const uaSummary = parseUserAgentSummary(userAgent);

  const forwardedChain =
    headers.get("x-forwarded-for")?.trim().slice(0, 200) || null;
  const country =
    safeDecodeHeader(
      headers.get("x-vercel-ip-country") ?? headers.get("cf-ipcountry")
    ) || null;
  const region = safeDecodeHeader(headers.get("x-vercel-ip-country-region"));
  const city = safeDecodeHeader(headers.get("x-vercel-ip-city"));
  const timezone = safeDecodeHeader(headers.get("x-vercel-ip-timezone"));
  const asn = safeDecodeHeader(headers.get("x-vercel-ip-as-number"));

  const acceptLanguage =
    headers.get("accept-language")?.split(",")[0]?.trim().slice(0, 32) || null;
  const secChUa = headers.get("sec-ch-ua")?.trim().slice(0, 140) || null;
  const secChUaPlatform =
    headers.get("sec-ch-ua-platform")?.replace(/"/g, "").trim().slice(0, 40) ||
    null;
  const secChUaMobile =
    headers.get("sec-ch-ua-mobile")?.trim().slice(0, 10) || null;
  const secFetchSite =
    headers.get("sec-fetch-site")?.trim().slice(0, 32) || null;
  const origin = headers.get("origin")?.trim().slice(0, 120) || null;
  const refererPath = safeRefererPath(headers.get("referer"));

  // Heuristic risk scoring for anomaly & brute-force detection
  const riskFlags: string[] = [];
  let riskScore = 0;

  if (uaSummary.deviceType === "bot") {
    riskScore += 30;
    riskFlags.push("automated_client");
  }
  if (!params.captchaPassed) {
    riskScore += 20;
    riskFlags.push("captcha_mismatch");
  }
  if (params.failureReason === "rate_limited") {
    riskScore += 45;
    riskFlags.push("rate_limit_triggered");
  }
  if (params.recentFailedAttempts15m >= 5) {
    riskScore += 35;
    riskFlags.push("brute_force_burst");
  } else if (params.recentFailedAttempts15m >= 3) {
    riskScore += 20;
    riskFlags.push("repeated_failures");
  }
  if (params.isNewIpForUser === true) {
    riskScore += 15;
    riskFlags.push("new_ip");
  }
  if (params.isNewDeviceForUser === true) {
    riskScore += 15;
    riskFlags.push("new_device");
  }
  if (secFetchSite && secFetchSite === "cross-site") {
    riskScore += 15;
    riskFlags.push("cross_site_request");
  }
  if (params.failureReason === "account_inactive") {
    riskScore += 25;
    riskFlags.push("inactive_account_probe");
  }
  if (params.failureReason === "user_not_found") {
    riskScore += 10;
    riskFlags.push("unknown_identifier");
  }

  riskScore = Math.min(100, riskScore);
  const riskLevel: LoginRiskLevel =
    riskScore >= 50 ? "high" : riskScore >= 25 ? "medium" : "low";

  return {
    schemaVersion: 1,
    timestampIso: new Date().toISOString(),
    identifierAttempted: params.identifierAttempted.slice(0, 120),
    captchaMode: params.captchaMode,
    captchaPassed: params.captchaPassed,
    failureReason: params.failureReason,
    latencyMs: Math.max(0, Date.now() - params.startedAtMs),
    network: {
      ipAddress,
      forwardedChain,
      country,
      region,
      city,
      timezone,
      asn,
    },
    client: {
      deviceType: uaSummary.deviceType,
      os: uaSummary.os,
      browser: uaSummary.browser,
      userAgent: userAgent.slice(0, 255),
      acceptLanguage,
      secChUa,
      secChUaPlatform,
      secChUaMobile,
      secFetchSite,
      origin,
      refererPath,
    },
    detection: {
      recentFailedAttempts15m: params.recentFailedAttempts15m,
      isNewIpForUser: params.isNewIpForUser,
      isNewDeviceForUser: params.isNewDeviceForUser,
      riskScore,
      riskLevel,
      riskFlags,
    },
  };
}
