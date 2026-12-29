import { generateSafeSlug } from "@/lib/cms/slug";

export interface GithubRepoSummary {
  id: number;
  name: string;
  fullName: string;
  description: string | null;
  htmlUrl: string;
  homepage: string | null;
  language: string | null;
  topics: string[];
  stargazersCount: number;
  defaultBranch: string;
  updatedAt: string;
  archived: boolean;
  disabled: boolean;
  isPrivate: boolean;
}

export interface ImportedProjectDraft {
  title: string;
  slug: string;
  repoLabel: string;
  summary: string;
  description: string;
  featuresText: string;
  techStackText: string;
  lifecycleStatus: "rilis" | "progres" | "update" | "plan";
  publishStatus: "draft";
  version: string;
  demoUrl: string;
  githubUrl: string;
  localSetupMd: string;
  thumbnailUrl: string;
  scheduledAt: string;
}

interface RawGithubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  language: string | null;
  topics?: string[];
  stargazers_count?: number;
  default_branch?: string;
  updated_at?: string;
  archived?: boolean;
  disabled?: boolean;
  private?: boolean;
}

export function extractGithubUsernameFromUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9-]{1,39}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname.toLowerCase().includes("github.com")) return null;
    const segments = parsed.pathname.split("/").filter(Boolean);
    const first = segments[0];
    if (first && /^[a-zA-Z0-9-]{1,39}$/.test(first)) {
      return first;
    }
    return null;
  } catch {
    return null;
  }
}

export function formatRepoTitle(repoName: string): string {
  return repoName
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function filterImportableRepos(
  repos: GithubRepoSummary[],
  existingProjects: Array<{
    slug: string;
    repoLabel: string | null;
    githubUrl: string | null;
  }>
): GithubRepoSummary[] {
  const existingFullNames = new Set<string>();
  const existingUrls = new Set<string>();
  const existingSlugs = new Set<string>();

  for (const p of existingProjects) {
    if (p.repoLabel) existingFullNames.add(p.repoLabel.trim().toLowerCase());
    if (p.githubUrl) {
      existingUrls.add(p.githubUrl.trim().replace(/\/+$/, "").toLowerCase());
    }
    existingSlugs.add(p.slug.trim().toLowerCase());
  }

  return repos.filter((repo) => {
    if (repo.isPrivate || repo.archived || repo.disabled) return false;
    const normFull = repo.fullName.toLowerCase();
    const normUrl = repo.htmlUrl.replace(/\/+$/, "").toLowerCase();
    const normSlug = generateSafeSlug(repo.name, "proyek").toLowerCase();
    if (existingFullNames.has(normFull)) return false;
    if (existingUrls.has(normUrl)) return false;
    if (existingSlugs.has(normSlug)) return false;
    return true;
  });
}

function extractReadmeSection(readme: string, headingRegex: RegExp): string {
  const lines = readme.split(/\r?\n/);
  let capturing = false;
  let capturedLevel = 2;
  const collected: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      if (!capturing && headingRegex.test(text)) {
        capturing = true;
        capturedLevel = level;
        continue;
      }
      if (capturing && level <= capturedLevel) {
        break;
      }
    }
    if (capturing) {
      collected.push(line);
    }
  }

  return collected.join("\n").trim();
}

function extractFeaturesFromReadme(readme: string): string[] {
  const section = extractReadmeSection(
    readme,
    /(fitur|features|keunggulan|highlights|capabilities)/i
  );
  const source = section || readme;
  const bullets = source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[-*•]\s+/.test(line))
    .map((line) =>
      line
        .replace(/^[-*•]\s+/, "")
        .replace(/[*_`[\]]/g, "")
        .trim()
    )
    .filter((line) => line.length >= 4 && line.length <= 160)
    .slice(0, 8);

  return Array.from(new Set(bullets));
}

function normalizeSafeHttpUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  const withProto = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export function buildProjectDraftFromGithub(params: {
  repo: GithubRepoSummary;
  languages: string[];
  latestVersion: string | null;
  hasStableRelease: boolean;
  readmeMd: string;
}): ImportedProjectDraft {
  const { repo, languages, latestVersion, hasStableRelease, readmeMd } = params;

  const title = formatRepoTitle(repo.name);
  const slug = generateSafeSlug(repo.name, "proyek");
  const demoUrl = normalizeSafeHttpUrl(repo.homepage);

  // Tech stack: gabungkan languages + topics (deduplikasi case-insensitive)
  const techSeen = new Set<string>();
  const techList: string[] = [];
  for (const raw of [...languages, ...repo.topics]) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!techSeen.has(key)) {
      techSeen.add(key);
      techList.push(clean);
    }
  }
  if (techList.length === 0 && repo.language) {
    techList.push(repo.language);
  }

  // Summary: deskripsi repo atau paragraf pertama README
  let summary = repo.description?.trim() ?? "";
  if (!summary && readmeMd) {
    const firstPara = readmeMd
      .split(/\r?\n\r?\n/)
      .map((p) => p.replace(/[#>*_`]/g, "").trim())
      .find((p) => p.length >= 20 && !p.startsWith("!["));
    summary = firstPara ? firstPara.slice(0, 240) : "";
  }
  if (summary.length < 10) {
    summary = `Proyek open-source ${title} (${repo.fullName}) berbasis ${techList.slice(0, 3).join(", ") || "web modern"}.`;
  }

  // Description: README lengkap (dibatasi agar rapi) atau fallback terstruktur
  const description =
    readmeMd.trim().length >= 30
      ? readmeMd.trim().slice(0, 12000)
      : `${summary}\n\nRepositori resmi: ${repo.htmlUrl}\nBranch utama: ${repo.defaultBranch}\nTeknologi: ${techList.join(", ") || "Open-Source Web"}`;

  // Features
  const readmeFeatures = readmeMd ? extractFeaturesFromReadme(readmeMd) : [];
  const features =
    readmeFeatures.length > 0
      ? readmeFeatures
      : [
          `Kode sumber terbuka di GitHub (${repo.fullName})`,
          ...(techList.length > 0
            ? [`Dibangun dengan ${techList.slice(0, 4).join(", ")}`]
            : []),
          ...(demoUrl ? [`Tersedia demo live di ${demoUrl}`] : []),
        ];

  // Local Setup Markdown
  const setupSection = readmeMd
    ? extractReadmeSection(
        readmeMd,
        /(instalasi|installation|getting started|quick start|cara menjalankan|setup|local development)/i
      )
    : "";
  const localSetupMd =
    setupSection.length >= 20
      ? setupSection.slice(0, 4000)
      : `\`\`\`bash\ngit clone ${repo.htmlUrl}.git\ncd ${repo.name}\nnpm install\nnpm run dev\n\`\`\``;

  const lifecycleStatus: "rilis" | "progres" | "update" | "plan" =
    hasStableRelease || Boolean(demoUrl)
      ? "rilis"
      : latestVersion
        ? "update"
        : "progres";

  return {
    title,
    slug,
    repoLabel: repo.fullName,
    summary: summary.slice(0, 280),
    description,
    featuresText: features.join("\n"),
    techStackText: techList.slice(0, 12).join(", ") || "WebApp",
    lifecycleStatus,
    publishStatus: "draft",
    version: latestVersion || "v0.1.0",
    demoUrl,
    githubUrl: repo.htmlUrl,
    localSetupMd,
    thumbnailUrl: `https://opengraph.githubassets.com/1/${repo.fullName}`,
    scheduledAt: "",
  };
}

function buildGithubHeaders(explicitToken?: string): HeadersInit {
  const token =
    explicitToken?.trim() ||
    process.env.GITHUB_API_TOKEN?.trim() ||
    process.env.GITHUB_TOKEN?.trim();
  return {
    Accept: "application/vnd.github+json",
    "User-Agent": "JawaDev-CMS/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function fetchGithubPublicRepos(
  username: string | null,
  explicitToken?: string
): Promise<{ ok: true; repos: GithubRepoSummary[] } | { ok: false; error: string }> {
  const token =
    explicitToken?.trim() ||
    process.env.GITHUB_API_TOKEN?.trim() ||
    process.env.GITHUB_TOKEN?.trim();

  let url = "";
  if (username) {
    url = `https://api.github.com/users/${encodeURIComponent(username)}/repos?type=public&sort=updated&per_page=100`;
  } else if (token) {
    url =
      "https://api.github.com/user/repos?visibility=public&affiliation=owner&sort=updated&per_page=100";
  } else {
    return {
      ok: false,
      error:
        "GitHub belum terhubung. Tautkan username GitHub di Profil Admin / Pengaturan atau isi GITHUB_API_TOKEN di .env.",
    };
  }

  try {
    const res = await fetch(url, {
      headers: buildGithubHeaders(token),
      cache: "no-store",
    });

    if (!res.ok) {
      if (res.status === 404) {
        return {
          ok: false,
          error: `Akun GitHub "${username}" tidak ditemukan.`,
        };
      }
      if (res.status === 403 || res.status === 429) {
        return {
          ok: false,
          error:
            "Batas rate limit GitHub API tercapai. Tambahkan GITHUB_API_TOKEN di .env / Vercel untuk kuota 5.000 req/jam.",
        };
      }
      return {
        ok: false,
        error: `GitHub API mengembalikan status ${res.status}.`,
      };
    }

    const rawList = (await res.json()) as RawGithubRepo[];
    const repos: GithubRepoSummary[] = rawList.map((r) => ({
      id: r.id,
      name: r.name,
      fullName: r.full_name,
      description: r.description,
      htmlUrl: r.html_url,
      homepage: r.homepage,
      language: r.language,
      topics: Array.isArray(r.topics) ? r.topics : [],
      stargazersCount: r.stargazers_count ?? 0,
      defaultBranch: r.default_branch ?? "main",
      updatedAt: r.updated_at ?? new Date().toISOString(),
      archived: Boolean(r.archived),
      disabled: Boolean(r.disabled),
      isPrivate: Boolean(r.private),
    }));

    return { ok: true, repos };
  } catch {
    return {
      ok: false,
      error: "Gagal terhubung ke api.github.com. Periksa koneksi internet server.",
    };
  }
}

export async function fetchGithubRepoFullDraft(
  fullName: string,
  explicitToken?: string
): Promise<{ ok: true; draft: ImportedProjectDraft } | { ok: false; error: string }> {
  if (!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(fullName)) {
    return { ok: false, error: "Format nama repositori tidak valid (owner/repo)." };
  }

  const headers = buildGithubHeaders(explicitToken);
  const base = `https://api.github.com/repos/${fullName}`;

  try {
    const repoRes = await fetch(base, { headers, cache: "no-store" });
    if (!repoRes.ok) {
      return {
        ok: false,
        error: `Gagal mengambil detail repositori ${fullName} (HTTP ${repoRes.status}).`,
      };
    }

    const r = (await repoRes.json()) as RawGithubRepo;
    if (r.private || r.archived || r.disabled) {
      return {
        ok: false,
        error: "Repositori ini tidak aktif atau bersifat privat.",
      };
    }

    const repo: GithubRepoSummary = {
      id: r.id,
      name: r.name,
      fullName: r.full_name,
      description: r.description,
      htmlUrl: r.html_url,
      homepage: r.homepage,
      language: r.language,
      topics: Array.isArray(r.topics) ? r.topics : [],
      stargazersCount: r.stargazers_count ?? 0,
      defaultBranch: r.default_branch ?? "main",
      updatedAt: r.updated_at ?? new Date().toISOString(),
      archived: Boolean(r.archived),
      disabled: Boolean(r.disabled),
      isPrivate: Boolean(r.private),
    };

    // Fetch languages, latest release/tags, dan README secara paralel
    const [langRes, relRes, tagRes, readmeRes] = await Promise.all([
      fetch(`${base}/languages`, { headers, cache: "no-store" }).catch(() => null),
      fetch(`${base}/releases/latest`, { headers, cache: "no-store" }).catch(() => null),
      fetch(`${base}/tags?per_page=1`, { headers, cache: "no-store" }).catch(() => null),
      fetch(`${base}/readme`, { headers, cache: "no-store" }).catch(() => null),
    ]);

    let languages: string[] = [];
    if (langRes && langRes.ok) {
      const langObj = (await langRes.json()) as Record<string, number>;
      languages = Object.keys(langObj);
    }

    let latestVersion: string | null = null;
    let hasStableRelease = false;
    if (relRes && relRes.ok) {
      const rel = (await relRes.json()) as {
        tag_name?: string;
        prerelease?: boolean;
      };
      if (rel.tag_name) {
        latestVersion = rel.tag_name;
        hasStableRelease = !rel.prerelease;
      }
    } else if (tagRes && tagRes.ok) {
      const tags = (await tagRes.json()) as Array<{ name?: string }>;
      if (tags[0]?.name) {
        latestVersion = tags[0].name;
      }
    }

    let readmeMd = "";
    if (readmeRes && readmeRes.ok) {
      const rm = (await readmeRes.json()) as {
        content?: string;
        encoding?: string;
      };
      if (rm.content && rm.encoding === "base64") {
        readmeMd = Buffer.from(rm.content.replace(/\n/g, ""), "base64").toString(
          "utf8"
        );
      }
    }

    const draft = buildProjectDraftFromGithub({
      repo,
      languages,
      latestVersion,
      hasStableRelease,
      readmeMd,
    });

    return { ok: true, draft };
  } catch {
    return {
      ok: false,
      error: "Terjadi kesalahan saat membaca metadata repositori dari GitHub.",
    };
  }
}
