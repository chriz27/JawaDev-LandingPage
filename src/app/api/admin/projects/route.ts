import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import {
  canTransitionContentStatus,
  hasPermission,
  PERMISSIONS,
} from "@/lib/auth/permissions";
import { projectPayloadSchema } from "@/lib/cms/validation";
import { saveProjectAttachments } from "@/lib/cms/project-attachments-db";
import { logAuditEvent } from "@/lib/audit";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.PROJECTS_READ)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const db = getDb();
  const projects = await db.project.findMany({
    orderBy: { updatedAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ ok: true, projects });
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.PROJECTS_WRITE)) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin membuat proyek." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = projectPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data proyek tidak valid." },
      { status: 400 }
    );
  }

  if (!canTransitionContentStatus(admin.roleSlug, "draft", parsed.data.publishStatus)) {
    return NextResponse.json(
      {
        error: `Peran ${admin.roleName} tidak diizinkan menyimpan proyek dengan status ${parsed.data.publishStatus}.`,
      },
      { status: 403 }
    );
  }

  const db = getDb();
  const existing = await db.project.findUnique({
    where: { slug: parsed.data.slug },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      { error: "Slug proyek sudah digunakan. Gunakan slug lain yang unik." },
      { status: 409 }
    );
  }

  const created = await db.project.create({
    data: {
      title: parsed.data.title,
      slug: parsed.data.slug,
      repoLabel: parsed.data.repoLabel || null,
      summary: parsed.data.summary,
      description: parsed.data.description,
      featuresJson: parsed.data.features,
      techStackJson: parsed.data.techStack,
      lifecycleStatus: parsed.data.lifecycleStatus,
      publishStatus: parsed.data.publishStatus,
      version: parsed.data.version,
      demoUrl: parsed.data.demoUrl || null,
      githubUrl: parsed.data.githubUrl || null,
      localSetupMd: parsed.data.localSetupMd || null,
      thumbnailUrl: parsed.data.thumbnailUrl || null,
      scheduledAt: parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : null,
      publishedAt: parsed.data.publishStatus === "publish" ? new Date() : null,
      deletedAt: parsed.data.publishStatus === "trash" ? new Date() : null,
      authorId: admin.id,
    },
  });

  if (parsed.data.attachments && parsed.data.attachments.length > 0) {
    await saveProjectAttachments(created.id, parsed.data.attachments);
  }

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: parsed.data.publishStatus === "publish" ? "publish" : "audit_admin",
    level: "info",
    module: "projects",
    action: "project_created",
    details: `Proyek "${created.title}" dibuat (status: ${created.publishStatus})`,
    actorId: admin.id,
    targetType: "Project",
    targetId: created.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true, project: created }, { status: 201 });
}
