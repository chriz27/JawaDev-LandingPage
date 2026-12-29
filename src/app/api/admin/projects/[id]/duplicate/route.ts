import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { logAuditEvent } from "@/lib/audit";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.PROJECTS_WRITE)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  const db = getDb();
  const source = await db.project.findUnique({ where: { id } });
  if (!source) {
    return NextResponse.json({ error: "Proyek tidak ditemukan." }, { status: 404 });
  }

  const suffix = Date.now().toString(36).slice(-4);
  const newSlug = `${source.slug.slice(0, 80)}-copy-${suffix}`;

  const duplicated = await db.project.create({
    data: {
      title: `${source.title} (Salinan)`,
      slug: newSlug,
      repoLabel: source.repoLabel,
      summary: source.summary,
      description: source.description,
      featuresJson: source.featuresJson ?? [],
      techStackJson: source.techStackJson ?? [],
      lifecycleStatus: source.lifecycleStatus,
      publishStatus: "draft",
      version: source.version,
      demoUrl: source.demoUrl,
      githubUrl: source.githubUrl,
      localSetupMd: source.localSetupMd,
      thumbnailUrl: source.thumbnailUrl,
      authorId: admin.id,
    },
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "info",
    module: "projects",
    action: "project_duplicated",
    details: `Proyek "${source.title}" diduplikasi menjadi "${duplicated.title}" (Draft).`,
    actorId: admin.id,
    targetType: "Project",
    targetId: duplicated.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true, project: duplicated }, { status: 201 });
}
