import { AdminPanelShell } from "@/components/admin/AdminPanelShell";
import { GithubImportButton } from "@/components/admin/GithubImportButton";
import { ProjectForm } from "@/components/admin/ProjectForm";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { requireAdmin } from "@/lib/auth/session";
import { fetchGithubRepoFullDraft } from "@/lib/cms/github-import";
import { getResolvedIntegrations } from "@/lib/cms/integrations";

export const dynamic = "force-dynamic";

interface NewProjectPageProps {
  searchParams: Promise<{ githubRepo?: string }>;
}

export default async function NewProjectPage({
  searchParams,
}: NewProjectPageProps) {
  const admin = await requireAdmin(PERMISSIONS.PROJECTS_WRITE);
  const canPublish = hasPermission(
    admin.permissions,
    PERMISSIONS.PROJECTS_PUBLISH
  );

  const [params, integrations] = await Promise.all([
    searchParams,
    getResolvedIntegrations(),
  ]);
  const githubRepo = params.githubRepo?.trim();
  const githubEnabled = Boolean(
    integrations.githubOauth.enabled &&
      (integrations.githubOauth.apiToken ||
        integrations.githubOauth.username ||
        integrations.githubOauth.clientId)
  );

  let importedDraft = undefined;
  let importError: string | null = null;

  if (githubRepo && githubEnabled) {
    const res = await fetchGithubRepoFullDraft(
      githubRepo,
      integrations.githubOauth.apiToken || undefined
    );
    if (res.ok) {
      importedDraft = res.draft;
    } else {
      importError = res.error;
    }
  }

  return (
    <AdminPanelShell
      admin={admin}
      activeNav="projects"
      title="Tambah Proyek Baru"
      badge={importedDraft ? "Import GitHub" : undefined}
      headerAction={<GithubImportButton enabled={githubEnabled} />}
    >
      <div className="mx-auto max-w-5xl space-y-4">
        {importedDraft ? (
          <div
            role="status"
            className="rounded-[14px] border border-amber-500/40 bg-[var(--status-progress-bg)] px-4 py-3 text-xs font-semibold text-[var(--status-progress)] dark:bg-amber-950/50 dark:text-amber-300"
          >
            Pratinjau Import GitHub (<code className="font-code">{importedDraft.repoLabel}</code>): seluruh kolom formulir telah diisi otomatis dan{" "}
            <strong>belum disimpan ke database</strong>. Silakan review atau
            sunting terlebih dahulu lalu klik tombol Simpan di bawah.
          </div>
        ) : null}

        {importError ? (
          <div
            role="alert"
            className="rounded-[14px] border border-red-500/40 bg-error-container px-4 py-3 text-xs font-semibold text-on-error-container"
          >
            Gagal mengimpor dari GitHub: {importError}
          </div>
        ) : null}

        <ProjectForm
          key={importedDraft?.repoLabel ?? "new-project"}
          mode="create"
          canPublish={canPublish}
          initialValues={importedDraft}
        />
      </div>
    </AdminPanelShell>
  );
}
