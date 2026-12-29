function isMatchingHost(
  candidateUrl: string,
  params: {
    host: string | null;
    forwardedHost?: string | null;
    appUrl?: string;
  }
): boolean {
  let candidateHost: string;
  try {
    candidateHost = new URL(candidateUrl).host.toLowerCase();
  } catch {
    return false;
  }

  if (params.host && candidateHost === params.host.toLowerCase()) {
    return true;
  }

  if (params.forwardedHost) {
    const firstForwarded = params.forwardedHost
      .split(",")[0]
      ?.trim()
      .toLowerCase();
    if (firstForwarded && candidateHost === firstForwarded) {
      return true;
    }
  }

  if (params.appUrl) {
    try {
      const appHost = new URL(params.appUrl).host.toLowerCase();
      if (candidateHost === appHost) {
        return true;
      }
    } catch {
      // Abaikan appUrl tidak valid
    }
  }

  return false;
}

/**
 * Validasi Same-Origin untuk melindungi endpoint mutasi CMS (/api/admin/*)
 * dari serangan Cross-Site Request Forgery (CSRF).
 */
export function isAllowedAdminOrigin(params: {
  origin: string | null;
  referer?: string | null;
  secFetchSite?: string | null;
  host: string | null;
  forwardedHost?: string | null;
  appUrl?: string;
}): boolean {
  // Tolak langsung jika browser menandai request berasal dari lintas-situs
  if (
    params.secFetchSite &&
    params.secFetchSite.trim().toLowerCase() === "cross-site"
  ) {
    return false;
  }

  if (params.origin) {
    return isMatchingHost(params.origin, params);
  }

  // Fallback verifikasi Referer apabila Origin tidak dikirim
  if (params.referer) {
    return isMatchingHost(params.referer, params);
  }

  // Request server-to-server atau non-browser tanpa Origin/Referer/cross-site
  return true;
}
