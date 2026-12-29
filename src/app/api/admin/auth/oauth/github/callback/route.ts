import { cookies } from "next/headers";
import {
  completeOAuthLogin,
  OAUTH_STATE_COOKIE,
  redirectWithSsoError,
  resolveOAuthBaseUrl,
  verifyOAuthStateCookie,
} from "@/lib/auth/oauth";
import { getResolvedIntegrations } from "@/lib/cms/integrations";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const startedAtMs = Date.now();
  const baseUrl = resolveOAuthBaseUrl(request);
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) {
    return redirectWithSsoError(
      baseUrl,
      `Login GitHub dibatalkan atau ditolak (${oauthError}).`
    );
  }

  const cookieStore = await cookies();
  const stateCookie = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  if (!verifyOAuthStateCookie(stateCookie, "github", state)) {
    return redirectWithSsoError(
      baseUrl,
      "Sesi OAuth GitHub tidak valid atau kedaluwarsa (state mismatch). Silakan coba lagi."
    );
  }

  if (!code) {
    return redirectWithSsoError(
      baseUrl,
      "Kode otorisasi GitHub tidak diterima."
    );
  }

  const integrations = await getResolvedIntegrations();
  const github = integrations.githubOauth;
  if (!github.enabled || !github.clientId || !github.clientSecret) {
    return redirectWithSsoError(
      baseUrl,
      "GitHub OAuth tidak aktif di pengaturan sistem."
    );
  }

  const redirectUri = `${baseUrl}/api/admin/auth/oauth/github/callback`;

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: github.clientId,
        client_secret: github.clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      return redirectWithSsoError(
        baseUrl,
        "Gagal menukar token otorisasi dengan GitHub. Pastikan Callback URL di GitHub OAuth App cocok."
      );
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return redirectWithSsoError(
        baseUrl,
        "Access token GitHub tidak ditemukan."
      );
    }

    const userRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "JawaDev-CMS-OAuth",
      },
    });

    if (!userRes.ok) {
      return redirectWithSsoError(
        baseUrl,
        "Gagal mengambil profil akun GitHub."
      );
    }

    const profile = (await userRes.json()) as { login?: string };
    if (!profile.login) {
      return redirectWithSsoError(
        baseUrl,
        "Username GitHub tidak ditemukan dari respons OAuth."
      );
    }

    return completeOAuthLogin({
      request,
      baseUrl,
      provider: "github",
      externalIdentity: profile.login,
      startedAtMs,
    });
  } catch {
    return redirectWithSsoError(
      baseUrl,
      "Terjadi gangguan jaringan saat menghubungi server GitHub OAuth."
    );
  }
}
