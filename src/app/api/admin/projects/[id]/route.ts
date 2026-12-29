import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import {
  canHardDeleteContent,
  canTransitionContentStatus,
  hasPermission,
  PERMISSIONS,
} from "@/lib/auth/permissions";
import { projectPayloadSchema } from "@/lib/cms/validation";
import { saveProjectAttachments } from "@/lib/cms/project-attachments-db";
import { logAuditEvent } from "@/lib/audit";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.PROJECTS_WRITE)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  const db = getDb();
  const current = await db.project.findUnique({ where: { id } });
  if (!current) {
    return NextResponse.json({ error: "Proyek tidak ditemukan." }, { status: 404 });
  }

  // Editor hanya boleh mengubah konten miliknya sendiri
  if (admin.roleSlug === "editor" && current.authorId !== admin.id) {
    return NextResponse.json(
      { error: "Editor hanya dapat mengubah proyek yang dibuatnya sendiri." },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  // Aksi cepat: restore dari Trash ke Draft
  if (body.action === "restore") {
    if (!canTransitionContentStatus(admin.roleSlug, current.publishStatus, "draft")) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin memulihkan proyek dari Trash." },
        { status: 403 }
      );
    }

    const restored = await db.project.update({
      where: { id },
      data: { publishStatus: "draft", deletedAt: null },
    });

    const { ipAddress, userAgent } = await getRequestMeta();
    await logAuditEvent({
      category: "audit_admin",
      level: "info",
      module: "projects",
      action: "project_restored",
      details: `Proyek "${restored.title}" dipulihkan ke Draft.`,
      actorId: admin.id,
      targetType: "Project",
      targetId: restored.id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ ok: true, project: restored });
  }

  const parsed = projectPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data proyek tidak valid." },
      { status: 400 }
    );
  }

  if (
    !canTransitionContentStatus(
      admin.roleSlug,
      current.publishStatus,
      parsed.data.publishStatus
    )
  ) {
    return NextResponse.json(
      {
        error: `Peran ${admin.roleName} tidak diizinkan mengubah status dari ${current.publishStatus} ke ${parsed.data.publishStatus}.`,
      },
      { status: 403 }
    );
  }

  const slugConflict = await db.project.findFirst({
    where: { slug: parsed.data.slug, id: { not: id } },
    select: { id: true },
  });
  if (slugConflict) {
    return NextResponse.json(
      { error: "Slug proyek sudah digunakan oleh proyek lain." },
      { status: 409 }
    );
  }

  const updated = await db.project.update({
    where: { id },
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
      publishedAt:
        parsed.data.publishStatus === "publish"
          ? current.publishedAt ?? new Date()
          : current.publishedAt,
      deletedAt: parsed.data.publishStatus === "trash" ? new Date() : null,
    },
  });

  if (parsed.data.attachments !== undefined) {
    await saveProjectAttachments(updated.id, parsed.data.attachments);
  }

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: parsed.data.publishStatus === "publish" ? "publish" : "audit_admin",
    level: "info",
    module: "projects",
    action: "project_updated",
    details: `Proyek "${updated.title}" diperbarui (status: ${updated.publishStatus})`,
    actorId: admin.id,
    targetType: "Project",
    targetId: updated.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true, project: updated });
}

export async function DELETE(request: Request, context: RouteContext) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }

  const { id } = await context.params;
  const url = new URL(request.url);
  const isHard = url.searchParams.get("hard") === "true";

  const db = getDb();
  const current = await db.project.findUnique({ where: { id } });
  if (!current) {
    return NextResponse.json({ error: "Proyek tidak ditemukan." }, { status: 404 });
  }

  const { ipAddress, userAgent } = await getRequestMeta();

  if (isHard) {
    if (
      !canHardDeleteContent(admin.roleSlug) ||
      !hasPermission(admin.permissions, PERMISSIONS.PROJECTS_DELETE)
    ) {
      return NextResponse.json(
        { error: "Hanya Superadmin yang dapat menghapus proyek secara permanen." },
        { status: 403 }
      );
    }

    await db.project.delete({ where: { id } });
    await logAuditEvent({
      category: "audit_admin",
      level: "warning",
      module: "projects",
      action: "project_hard_deleted",
      details: `Proyek "${current.title}" dihapus permanen.`,
      actorId: admin.id,
      targetType: "Project",
      targetId: id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ ok: true, deleted: "hard" });
  }

  if (!canTransitionContentStatus(admin.roleSlug, current.publishStatus, "trash")) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin memindahkan proyek ke Trash." },
      { status: 403 }
    );
  }

  await db.project.update({
    where: { id },
    data: { publishStatus: "trash", deletedAt: new Date() },
  });

  await logAuditEvent({
    category: "audit_admin",
    level: "info",
    module: "projects",
    action: "project_trashed",
    details: `Proyek "${current.title}" dipindahkan ke Trash.`,
    actorId: admin.id,
    targetType: "Project",
    targetId: id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({ ok: true, deleted: "trash" });
}
