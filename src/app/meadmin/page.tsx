import { redirect } from "next/navigation";
import { TerminalLoginForm } from "@/components/admin/TerminalLoginForm";
import { getCurrentAdmin } from "@/lib/auth/session";
import { getResolvedIntegrations } from "@/lib/cms/integrations";
import { appEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

interface MeAdminLoginPageProps {
  searchParams: Promise<{ sso_error?: string }>;
}

export default async function MeAdminLoginPage({
  searchParams,
}: MeAdminLoginPageProps) {
  const existingAdmin = await getCurrentAdmin();
  if (existingAdmin) {
    redirect("/admin");
  }

  const [params, integrations] = await Promise.all([
    searchParams,
    getResolvedIntegrations(),
  ]);

  const googleSsoAvailable = Boolean(
    integrations.googleOauth.enabled &&
      integrations.googleOauth.clientId &&
      integrations.googleOauth.clientSecret
  );
  const githubSsoAvailable = Boolean(
    integrations.githubOauth.enabled &&
      integrations.githubOauth.clientId &&
      integrations.githubOauth.clientSecret
  );

  return (
    <main className="min-h-[100dvh] w-full bg-[#0B0D11] text-[#E4E2E5]">
      <TerminalLoginForm
        databaseConfigured={Boolean(appEnv.DATABASE_URL)}
        googleSsoAvailable={googleSsoAvailable}
        googleOneTapClientId={
          googleSsoAvailable ? integrations.googleOauth.clientId : undefined
        }
        githubSsoAvailable={githubSsoAvailable}
        initialSsoError={params.sso_error?.trim() || undefined}
      />
    </main>
  );
}
