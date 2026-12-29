import { NextResponse } from "next/server";
import {
  attachOAuthStateCookie,
  createOAuthStateToken,
  redirectWithSsoError,
  resolveOAuthBaseUrl,
} from "@/lib/auth/oauth";
import { getResolvedIntegrations } from "@/lib/cms/integrations";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const baseUrl = resolveOAuthBaseUrl(request);
  const integrations = await getResolvedIntegrations();
  const google = integrations.googleOauth;

  if (!google.enabled || !google.clientId || !google.clientSecret) {
    return redirectWithSsoError(
      baseUrl,
      "Google OAuth belum diaktifkan atau Client ID/Secret belum dikonfigurasi."
    );
  }

  const state = createOAuthStateToken();
  const redirectUri = `${baseUrl}/api/admin/auth/oauth/google/callback`;

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", google.clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");
  if (google.allowedDomain) {
    authUrl.searchParams.set("hd", google.allowedDomain);
  }

  const response = NextResponse.redirect(authUrl);
  attachOAuthStateCookie(response, "google", state, baseUrl);
  return response;
}
