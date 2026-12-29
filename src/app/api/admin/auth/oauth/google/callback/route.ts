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
      `Login Google dibatalkan atau ditolak (${oauthError}).`
    );
  }

  const cookieStore = await cookies();
  const stateCookie = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  if (!verifyOAuthStateCookie(stateCookie, "google", state)) {
    return redirectWithSsoError(
      baseUrl,
      "Sesi OAuth Google tidak valid atau kedaluwarsa (state mismatch). Silakan coba lagi."
    );
  }

  if (!code) {
    return redirectWithSsoError(
      baseUrl,
      "Kode otorisasi Google tidak diterima."
    );
  }

  const integrations = await getResolvedIntegrations();
  const google = integrations.googleOauth;
  if (!google.enabled || !google.clientId || !google.clientSecret) {
    return redirectWithSsoError(
      baseUrl,
      "Google OAuth tidak aktif di pengaturan sistem."
    );
  }

  const redirectUri = `${baseUrl}/api/admin/auth/oauth/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: google.clientId,
        client_secret: google.clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }).toString(),
    });

    if (!tokenRes.ok) {
      return redirectWithSsoError(
        baseUrl,
        "Gagal menukar token otorisasi dengan Google. Pastikan Redirect URI di Google Cloud Console cocok."
      );
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return redirectWithSsoError(
        baseUrl,
        "Access token Google tidak ditemukan."
      );
    }

    const userRes = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );

    if (!userRes.ok) {
      return redirectWithSsoError(
        baseUrl,
        "Gagal mengambil profil akun Google."
      );
    }

    const profile = (await userRes.json()) as {
      email?: string;
      email_verified?: boolean;
    };

    if (!profile.email || !profile.email_verified) {
      return redirectWithSsoError(
        baseUrl,
        "Email akun Google belum terverifikasi."
      );
    }

    if (
      google.allowedDomain &&
      !profile.email
        .toLowerCase()
        .endsWith(`@${google.allowedDomain.toLowerCase()}`)
    ) {
      return redirectWithSsoError(
        baseUrl,
        `Hanya domain @${google.allowedDomain} yang diizinkan login Google SSO.`
      );
    }

    return completeOAuthLogin({
      request,
      baseUrl,
      provider: "google",
      externalIdentity: profile.email,
      startedAtMs,
    });
  } catch {
    return redirectWithSsoError(
      baseUrl,
      "Terjadi gangguan jaringan saat menghubungi server Google OAuth."
    );
  }
}
