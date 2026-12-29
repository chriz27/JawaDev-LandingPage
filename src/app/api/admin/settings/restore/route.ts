import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { logAuditEvent } from "@/lib/audit";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import {
  fullBackupPayloadSchema,
  verifyBackupChecksum,
} from "@/lib/cms/backup";
import { getDb } from "@/lib/db";
import { revalidatePublicContent } from "@/lib/public/cache";

const MAX_BACKUP_BYTES = 15 * 1024 * 1024; // 15 MB

function toDate(val: unknown): Date {
  if (val instanceof Date) return val;
  if (typeof val === "string" || typeof val === "number") {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

function toNullableDate(val: unknown): Date | null {
  if (val === null || val === undefined || val === "") return null;
  const d = new Date(String(val));
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (admin.roleSlug !== "superadmin") {
    return NextResponse.json(
      { error: "Hanya Superadmin yang dapat menjalankan Full Restore." },
      { status: 403 }
    );
  }

  let rawText = "";
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json(
      { error: "Gagal membaca berkas backup." },
      { status: 400 }
    );
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_BACKUP_BYTES) {
    return NextResponse.json(
      { error: "Ukuran berkas backup melebihi batas maksimal 15 MB." },
      { status: 413 }
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { error: "Format berkas bukan JSON yang valid." },
      { status: 400 }
    );
  }

  const validated = fullBackupPayloadSchema.safeParse(parsedJson);
  if (!validated.success) {
    return NextResponse.json(
      {
        error:
          "Struktur berkas backup tidak sesuai skema Full Backup JawaDev v2.",
      },
      { status: 400 }
    );
  }

  const backup = validated.data;
  if (!verifyBackupChecksum(backup)) {
    return NextResponse.json(
      {
        error:
          "Checksum SHA-256 tidak cocok! Berkas backup mungkin rusak atau telah dimodifikasi.",
      },
      { status: 400 }
    );
  }

  const db = getDb();
  const d = backup.data;

  try {
    await db.$transaction(
      async (tx) => {
        // 1. Permissions & Roles
        for (const perm of d.permissions) {
          const p = perm as {
            id: string;
            key: string;
            label: string;
            group: string;
          };
          await tx.permission.upsert({
            where: { id: p.id },
            update: { key: p.key, label: p.label, group: p.group },
            create: { id: p.id, key: p.key, label: p.label, group: p.group },
          });
        }

        for (const role of d.roles) {
          const r = role as {
            id: string;
            slug: string;
            name: string;
            description?: string | null;
          };
          await tx.role.upsert({
            where: { id: r.id },
            update: {
              slug: r.slug,
              name: r.name,
              description: r.description ?? null,
            },
            create: {
              id: r.id,
              slug: r.slug,
              name: r.name,
              description: r.description ?? null,
            },
          });
        }

        for (const rp of d.rolePermissions) {
          const item = rp as { roleId: string; permissionId: string };
          await tx.rolePermission.upsert({
            where: {
              roleId_permissionId: {
                roleId: item.roleId,
                permissionId: item.permissionId,
              },
            },
            update: {},
            create: {
              roleId: item.roleId,
              permissionId: item.permissionId,
            },
          });
        }

        // 2. AdminUser (upsert agar sesi Superadmin aktif tidak terkunci)
        for (const user of d.adminUsers) {
          const u = user as {
            id: string;
            name: string;
            username: string;
            email: string;
            passwordHash: string;
            bio?: string | null;
            avatarUrl?: string | null;
            isActive?: boolean;
            roleId: string;
            lastLoginAt?: string | null;
            createdAt?: string;
          };
          // Pastikan Superadmin yang sedang menjalankan restore tetap aktif
          const safeIsActive =
            u.id === admin.id ? true : Boolean(u.isActive ?? true);

          await tx.adminUser.upsert({
            where: { id: u.id },
            update: {
              name: u.name,
              username: u.username,
              email: u.email,
              passwordHash: u.passwordHash,
              bio: u.bio ?? null,
              avatarUrl: u.avatarUrl ?? null,
              isActive: safeIsActive,
              roleId: u.roleId,
              lastLoginAt: toNullableDate(u.lastLoginAt),
            },
            create: {
              id: u.id,
              name: u.name,
              username: u.username,
              email: u.email,
              passwordHash: u.passwordHash,
              bio: u.bio ?? null,
              avatarUrl: u.avatarUrl ?? null,
              isActive: safeIsActive,
              roleId: u.roleId,
              lastLoginAt: toNullableDate(u.lastLoginAt),
              createdAt: toDate(u.createdAt),
            },
          });
        }

        // 3. SiteSetting & SystemSetting (replace penuh sesuai backup)
        await tx.siteSetting.deleteMany();
        if (d.siteSettings.length > 0) {
          await tx.siteSetting.createMany({
            data: d.siteSettings.map((s) => {
              const row = s as { key: string; value: string; group?: string };
              return {
                key: row.key,
                value: row.value,
                group: row.group ?? "identity",
              };
            }),
            skipDuplicates: true,
          });
        }

        await tx.systemSetting.deleteMany();
        if (d.systemSettings.length > 0) {
          await tx.systemSetting.createMany({
            data: d.systemSettings.map((s) => {
              const row = s as { key: string; value: string };
              return { key: row.key, value: row.value };
            }),
            skipDuplicates: true,
          });
        }

        // 4. Pages & PageSections
        await tx.pageSection.deleteMany();
        await tx.page.deleteMany();
        for (const page of d.pages) {
          const p = page as {
            id: string;
            slug: string;
            title: string;
            isActive?: boolean;
            createdAt?: string;
          };
          await tx.page.create({
            data: {
              id: p.id,
              slug: p.slug,
              title: p.title,
              isActive: p.isActive ?? true,
              createdAt: toDate(p.createdAt),
            },
          });
        }
        for (const sec of d.pageSections) {
          const s = sec as {
            id: string;
            pageId: string;
            key: string;
            name: string;
            type: string;
            position?: string;
            contentJson?: Prisma.InputJsonValue;
            customHtmlSanitized?: string | null;
            sortOrder?: number;
            isActive?: boolean;
            createdAt?: string;
          };
          await tx.pageSection.create({
            data: {
              id: s.id,
              pageId: s.pageId,
              key: s.key,
              name: s.name,
              type: s.type,
              position: s.position ?? "main",
              contentJson: s.contentJson ?? {},
              customHtmlSanitized: s.customHtmlSanitized ?? null,
              sortOrder: s.sortOrder ?? 0,
              isActive: s.isActive ?? true,
              createdAt: toDate(s.createdAt),
            },
          });
        }

        // 5. Article Categories, Articles, Projects, Changelogs, Media
        await tx.projectChangelog.deleteMany();
        await tx.project.deleteMany();
        await tx.article.deleteMany();
        await tx.articleCategory.deleteMany();

        for (const cat of d.articleCategories) {
          const c = cat as {
            id: string;
            name: string;
            slug: string;
            description?: string | null;
            sortOrder?: number;
            createdAt?: string;
          };
          await tx.articleCategory.create({
            data: {
              id: c.id,
              name: c.name,
              slug: c.slug,
              description: c.description ?? null,
              sortOrder: c.sortOrder ?? 0,
              createdAt: toDate(c.createdAt),
            },
          });
        }

        for (const proj of d.projects) {
          const p = proj as {
            id: string;
            title: string;
            slug: string;
            repoLabel?: string | null;
            summary: string;
            description: string;
            featuresJson?: Prisma.InputJsonValue;
            techStackJson?: Prisma.InputJsonValue;
            lifecycleStatus: "rilis" | "progres" | "update" | "plan";
            publishStatus: "draft" | "pending" | "publish" | "schedule" | "trash";
            version?: string;
            demoUrl?: string | null;
            githubUrl?: string | null;
            localSetupMd?: string | null;
            thumbnailUrl?: string | null;
            favoritesCount?: number;
            scheduledAt?: string | null;
            publishedAt?: string | null;
            deletedAt?: string | null;
            authorId: string;
            createdAt?: string;
          };
          await tx.project.create({
            data: {
              id: p.id,
              title: p.title,
              slug: p.slug,
              repoLabel: p.repoLabel ?? null,
              summary: p.summary,
              description: p.description,
              featuresJson: p.featuresJson ?? [],
              techStackJson: p.techStackJson ?? [],
              lifecycleStatus: p.lifecycleStatus,
              publishStatus: p.publishStatus,
              version: p.version ?? "v0.1.0",
              demoUrl: p.demoUrl ?? null,
              githubUrl: p.githubUrl ?? null,
              localSetupMd: p.localSetupMd ?? null,
              thumbnailUrl: p.thumbnailUrl ?? null,
              favoritesCount: p.favoritesCount ?? 0,
              scheduledAt: toNullableDate(p.scheduledAt),
              publishedAt: toNullableDate(p.publishedAt),
              deletedAt: toNullableDate(p.deletedAt),
              authorId: p.authorId,
              createdAt: toDate(p.createdAt),
            },
          });
        }

        for (const cl of d.projectChangelogs) {
          const c = cl as {
            id: string;
            projectId: string;
            version: string;
            title: string;
            notes: string;
            releasedAt?: string;
            createdAt?: string;
          };
          await tx.projectChangelog.create({
            data: {
              id: c.id,
              projectId: c.projectId,
              version: c.version,
              title: c.title,
              notes: c.notes,
              releasedAt: toDate(c.releasedAt),
              createdAt: toDate(c.createdAt),
            },
          });
        }

        for (const art of d.articles) {
          const a = art as {
            id: string;
            title: string;
            slug: string;
            excerpt: string;
            contentRaw: string;
            contentHtml: string;
            tagsJson?: Prisma.InputJsonValue;
            thumbnailUrl?: string | null;
            readingMinutes?: number;
            favoritesCount?: number;
            publishStatus: "draft" | "pending" | "publish" | "schedule" | "trash";
            scheduledAt?: string | null;
            publishedAt?: string | null;
            deletedAt?: string | null;
            categoryId: string;
            authorId: string;
            createdAt?: string;
          };
          await tx.article.create({
            data: {
              id: a.id,
              title: a.title,
              slug: a.slug,
              excerpt: a.excerpt,
              contentRaw: a.contentRaw,
              contentHtml: a.contentHtml,
              tagsJson: a.tagsJson ?? [],
              thumbnailUrl: a.thumbnailUrl ?? null,
              readingMinutes: a.readingMinutes ?? 3,
              favoritesCount: a.favoritesCount ?? 0,
              publishStatus: a.publishStatus,
              scheduledAt: toNullableDate(a.scheduledAt),
              publishedAt: toNullableDate(a.publishedAt),
              deletedAt: toNullableDate(a.deletedAt),
              categoryId: a.categoryId,
              authorId: a.authorId,
              createdAt: toDate(a.createdAt),
            },
          });
        }

        // 6. ContentMedia (upsert agar referensi media tetap terjaga)
        for (const media of d.contentMedia) {
          const m = media as {
            id: string;
            driver: string;
            path: string;
            url: string;
            originalName: string;
            mimeType: string;
            sizeBytes: number;
            uploadedById: string;
            createdAt?: string;
          };
          await tx.contentMedia.upsert({
            where: { id: m.id },
            update: {
              driver: m.driver,
              path: m.path,
              url: m.url,
              originalName: m.originalName,
              mimeType: m.mimeType,
              sizeBytes: m.sizeBytes,
            },
            create: {
              id: m.id,
              driver: m.driver,
              path: m.path,
              url: m.url,
              originalName: m.originalName,
              mimeType: m.mimeType,
              sizeBytes: m.sizeBytes,
              uploadedById: m.uploadedById,
              createdAt: toDate(m.createdAt),
            },
          });
        }

        // 7. AnalyticsEvents & AuditLogs (merge dengan skipDuplicates)
        if (d.analyticsEvents.length > 0) {
          await tx.analyticsEvent.createMany({
            data: d.analyticsEvents.map((ev) => {
              const e = ev as {
                id: string;
                eventType?: string;
                targetType?: string | null;
                targetId?: string | null;
                path: string;
                visitorHash: string;
                createdAt?: string;
              };
              return {
                id: e.id,
                eventType: e.eventType ?? "page_view",
                targetType: e.targetType ?? null,
                targetId: e.targetId ?? null,
                path: e.path,
                visitorHash: e.visitorHash,
                createdAt: toDate(e.createdAt),
              };
            }),
            skipDuplicates: true,
          });
        }

        if (d.auditLogs.length > 0) {
          await tx.auditLog.createMany({
            data: d.auditLogs.map((log) => {
              const l = log as {
                id: string;
                category: "audit_admin" | "publish" | "info" | "auth" | "warning";
                level: "info" | "warning" | "error" | "security";
                module: string;
                action: string;
                details: string;
                actorId?: string | null;
                targetType?: string | null;
                targetId?: string | null;
                ipAddress?: string | null;
                userAgent?: string | null;
                metaJson?: Prisma.InputJsonValue;
                createdAt?: string;
              };
              return {
                id: l.id,
                category: l.category,
                level: l.level,
                module: l.module,
                action: l.action,
                details: l.details,
                actorId: l.actorId ?? null,
                targetType: l.targetType ?? null,
                targetId: l.targetId ?? null,
                ipAddress: l.ipAddress ?? null,
                userAgent: l.userAgent ?? null,
                ...(l.metaJson !== undefined ? { metaJson: l.metaJson } : {}),
                createdAt: toDate(l.createdAt),
              };
            }),
            skipDuplicates: true,
          });
        }
      },
      { timeout: 30000 }
    );
  } catch (err) {
    console.error("[full_restore] rollback error:", err);
    return NextResponse.json(
      {
        error:
          "Full Restore dibatalkan (transaksi rollback) karena terjadi kesalahan saat memulihkan data database.",
      },
      { status: 500 }
    );
  }

  revalidatePublicContent();

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "security",
    module: "settings",
    action: "cms_full_restore_executed",
    details: `Full Restore berhasil dijalankan oleh @${admin.username} dari backup ${backup.exportedAt} (${d.projects.length} proyek, ${d.articles.length} artikel, ${d.siteSettings.length} setting).`,
    actorId: admin.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({
    ok: true,
    restoredCounts: backup.counts,
    exportedAt: backup.exportedAt,
  });
}
