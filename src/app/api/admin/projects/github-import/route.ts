import { NextResponse } from "next/server";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { getAdminSecurityPrefs } from "@/lib/auth/security-prefs";
import { getCurrentAdmin } from "@/lib/auth/session";
import {
  extractGithubUsernameFromUrl,
  fetchGithubPublicRepos,
  fetchGithubRepoFullDraft,
  filterImportableRepos,
} from "@/lib/cms/github-import";
import { getResolvedIntegrations } from "@/lib/cms/integrations";
import { getDb } from "@/lib/db";

export async function GET(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.PROJECTS_WRITE)) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin mengimpor proyek." },
      { status: 403 }
    );
  }

  const url = new URL(request.url);
  const selectedRepo = url.searchParams.get("repo")?.trim();

  const integrations = await getResolvedIntegrations();
  const githubEnabled = integrations.githubOauth.enabled;
  const resolvedToken = integrations.githubOauth.apiToken || undefined;

  if (!githubEnabled) {
    return NextResponse.json({
      ok: true,
      connected: false,
      username: null,
      hasApiToken: false,
      repos: [],
      error:
        "Integrasi GitHub belum diaktifkan di Pengaturan Situs.",
    });
  }

  // Mode 1: Ambil detail lengkap 1 repositori untuk auto-fill form proyek
  if (selectedRepo) {
    const result = await fetchGithubRepoFullDraft(selectedRepo, resolvedToken);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, draft: result.draft });
  }

  // Mode 2: Daftar repositori publik & aktif yang belum ada di daftar proyek
  const db = getDb();
  const [securityPrefs, githubSetting, existingProjects] = await Promise.all([
    getAdminSecurityPrefs(admin.id),
    db.siteSetting.findUnique({ where: { key: "social_github" } }),
    db.project.findMany({
      where: { publishStatus: { not: "trash" } },
      select: { slug: true, repoLabel: true, githubUrl: true },
    }),
  ]);

  const settingsUsername = githubSetting?.value
    ? extractGithubUsernameFromUrl(githubSetting.value)
    : null;
  const profileUsername = securityPrefs.ssoGithubUsername?.trim() || null;
  const integrationUsername = integrations.githubOauth.username?.trim() || null;

  const resolvedUsername =
    integrationUsername || profileUsername || settingsUsername || null;
  const isConnected = Boolean(resolvedToken || resolvedUsername);

  if (!isConnected) {
    return NextResponse.json({
      ok: true,
      connected: false,
      username: null,
      hasApiToken: false,
      repos: [],
    });
  }

  const fetched = await fetchGithubPublicRepos(resolvedUsername, resolvedToken);
  if (!fetched.ok) {
    return NextResponse.json(
      {
        ok: false,
        connected: true,
        username: resolvedUsername,
        hasApiToken: Boolean(resolvedToken),
        error: fetched.error,
      },
      { status: 502 }
    );
  }

  const importable = filterImportableRepos(fetched.repos, existingProjects);

  return NextResponse.json({
    ok: true,
    connected: true,
    username: resolvedUsername,
    hasApiToken: Boolean(resolvedToken),
    totalPublicRepos: fetched.repos.filter(
      (r) => !r.isPrivate && !r.archived && !r.disabled
    ).length,
    repos: importable,
  });
}
