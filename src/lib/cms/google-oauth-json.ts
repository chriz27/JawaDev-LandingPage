export interface ParsedGoogleOAuthJson {
  ok: true;
  clientId: string;
  clientSecret: string;
  projectId?: string;
  redirectUris: string[];
  clientType: "web" | "installed" | "flat";
  warning?: string;
}

export interface ParsedGoogleOAuthJsonError {
  ok: false;
  error: string;
}

export function parseGoogleOAuthCredentialsJson(
  rawText: string
): ParsedGoogleOAuthJson | ParsedGoogleOAuthJsonError {
  let root: unknown;
  try {
    root = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: "File bukan format JSON yang valid.",
    };
  }

  if (!root || typeof root !== "object" || Array.isArray(root)) {
    return {
      ok: false,
      error: "Struktur JSON Google OAuth tidak dikenali.",
    };
  }

  const obj = root as Record<string, unknown>;
  let section: Record<string, unknown> | null = null;
  let clientType: "web" | "installed" | "flat" = "web";

  if (obj.web && typeof obj.web === "object" && !Array.isArray(obj.web)) {
    section = obj.web as Record<string, unknown>;
    clientType = "web";
  } else if (
    obj.installed &&
    typeof obj.installed === "object" &&
    !Array.isArray(obj.installed)
  ) {
    section = obj.installed as Record<string, unknown>;
    clientType = "installed";
  } else if (typeof obj.client_id === "string") {
    section = obj;
    clientType = "flat";
  }

  if (!section) {
    return {
      ok: false,
      error:
        'Berkas JSON tidak memiliki objek "web" (OAuth 2.0 Web Application) dari Google Cloud Console.',
    };
  }

  const clientId =
    typeof section.client_id === "string" ? section.client_id.trim() : "";
  const clientSecret =
    typeof section.client_secret === "string"
      ? section.client_secret.trim()
      : "";
  const projectId =
    typeof section.project_id === "string" && section.project_id.trim()
      ? section.project_id.trim()
      : undefined;
  const redirectUris = Array.isArray(section.redirect_uris)
    ? section.redirect_uris
        .filter((u): u is string => typeof u === "string" && u.trim().length > 0)
        .map((u) => u.trim())
    : [];

  if (!clientId) {
    return {
      ok: false,
      error: "Field client_id tidak ditemukan atau kosong di dalam berkas JSON.",
    };
  }

  if (!clientSecret) {
    return {
      ok: false,
      error:
        "Field client_secret tidak ditemukan atau kosong di dalam berkas JSON.",
    };
  }

  return {
    ok: true,
    clientId,
    clientSecret,
    projectId,
    redirectUris,
    clientType,
    warning:
      clientType === "installed"
        ? 'Berkas ini bertipe Desktop ("installed"). Untuk login web, disarankan memakai OAuth Client bertipe Web Application di Google Cloud Console.'
        : undefined,
  };
}
