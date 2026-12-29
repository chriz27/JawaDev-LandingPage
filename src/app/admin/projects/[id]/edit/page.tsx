import { notFound } from "next/navigation";
import { AdminPanelShell } from "@/components/admin/AdminPanelShell";
import { ProjectForm } from "@/components/admin/ProjectForm";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { requireAdmin } from "@/lib/auth/session";
import { getProjectAttachments } from "@/lib/cms/project-attachments-db";
import { getDb } from "@/lib/db";
import { parseProjectFeatures, parseStringArray } from "@/lib/public/queries";

export const dynamic = "force-dynamic";

interface EditProjectPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditProjectPage({ params }: EditProjectPageProps) {
  const admin = await requireAdmin(PERMISSIONS.PROJECTS_WRITE);
  const { id } = await params;
  const db = getDb();
  const project = await db.project.findUnique({ where: { id } });

  if (!project) notFound();
  if (admin.roleSlug === "editor" && project.authorId !== admin.id) {
    notFound();
  }

  const [features, stack, attachments] = [
    parseProjectFeatures(project.featuresJson),
    parseStringArray(project.techStackJson),
    await getProjectAttachments(project.id),
  ];
  const canPublish = hasPermission(
    admin.permissions,
    PERMISSIONS.PROJECTS_PUBLISH
  );

  return (
    <AdminPanelShell
      admin={admin}
      activeNav="projects"
      title={`Edit Proyek: ${project.title}`}
    >
      <ProjectForm
        mode="edit"
        canPublish={canPublish}
        initialValues={{
          id: project.id,
          title: project.title,
          slug: project.slug,
          repoLabel: project.repoLabel ?? "",
          summary: project.summary,
          description: project.description,
          featuresText: features
            .map((f) => (f.description ? `${f.title}: ${f.description}` : f.title))
            .join("\n"),
          techStackText: stack.join(", "),
          lifecycleStatus: project.lifecycleStatus,
          publishStatus:
            project.publishStatus === "trash" ? "draft" : project.publishStatus,
          version: project.version,
          demoUrl: project.demoUrl ?? "",
          githubUrl: project.githubUrl ?? "",
          localSetupMd: project.localSetupMd ?? "",
          thumbnailUrl: project.thumbnailUrl ?? "",
          attachments,
          scheduledAt: project.scheduledAt
            ? project.scheduledAt.toISOString().slice(0, 16)
            : "",
        }}
      />
    </AdminPanelShell>
  );
}
