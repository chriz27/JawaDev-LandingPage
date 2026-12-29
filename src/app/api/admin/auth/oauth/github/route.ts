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
  const github = integrations.githubOauth;

  if (!github.enabled || !github.clientId || !github.clientSecret) {
    return redirectWithSsoError(
      baseUrl,
      "GitHub OAuth belum diaktifkan atau Client ID/Secret belum dikonfigurasi."
    );
  }

  const state = createOAuthStateToken();
  const redirectUri = `${baseUrl}/api/admin/auth/oauth/github/callback`;

  const authUrl = new URL("https://github.com/login/oauth/authorize");
  authUrl.searchParams.set("client_id", github.clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", "read:user user:email");
  authUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(authUrl);
  attachOAuthStateCookie(response, "github", state, baseUrl);
  return response;
}
