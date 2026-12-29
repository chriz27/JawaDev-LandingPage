import { NextResponse, type NextRequest } from "next/server";
import { isAllowedAdminOrigin } from "@/lib/security/origin";

const MUTATING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/admin") && MUTATING_METHODS.has(request.method)) {
    const allowed = isAllowedAdminOrigin({
      origin: request.headers.get("origin"),
      referer: request.headers.get("referer"),
      secFetchSite: request.headers.get("sec-fetch-site"),
      host: request.headers.get("host"),
      forwardedHost: request.headers.get("x-forwarded-host"),
      appUrl: process.env.NEXT_PUBLIC_APP_URL,
    });

    if (!allowed) {
      return NextResponse.json(
        { error: "Permintaan lintas-origin tidak diizinkan (CSRF check)." },
        { status: 403 }
      );
    }
  }

  const response = NextResponse.next();

  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api/admin") ||
    pathname.startsWith("/meadmin")
  ) {
    response.headers.set("Cache-Control", "no-store, max-age=0");
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/meadmin"],
};
