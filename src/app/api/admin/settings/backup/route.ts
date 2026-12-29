import { NextResponse } from "next/server";
import { logAuditEvent } from "@/lib/audit";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import {
  computeBackupChecksum,
  FULL_BACKUP_SCHEMA_VERSION,
  type FullBackupData,
  type FullBackupPayload,
} from "@/lib/cms/backup";
import { getDb } from "@/lib/db";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (admin.roleSlug !== "superadmin") {
    return NextResponse.json(
      { error: "Hanya Superadmin yang dapat membuat Full Backup database." },
      { status: 403 }
    );
  }

  const db = getDb();
  const [
    permissions,
    roles,
    rolePermissions,
    adminUsers,
    siteSettings,
    systemSettings,
    pages,
    pageSections,
    articleCategories,
    projects,
    projectChangelogs,
    articles,
    contentMedia,
    analyticsEvents,
    auditLogs,
  ] = await Promise.all([
    db.permission.findMany({ orderBy: { key: "asc" } }),
    db.role.findMany({ orderBy: { slug: "asc" } }),
    db.rolePermission.findMany(),
    db.adminUser.findMany({ orderBy: { createdAt: "asc" } }),
    db.siteSetting.findMany({ orderBy: { key: "asc" } }),
    db.systemSetting.findMany({ orderBy: { key: "asc" } }),
    db.page.findMany({ orderBy: { slug: "asc" } }),
    db.pageSection.findMany({ orderBy: { sortOrder: "asc" } }),
    db.articleCategory.findMany({ orderBy: { sortOrder: "asc" } }),
    db.project.findMany({ orderBy: { createdAt: "asc" } }),
    db.projectChangelog.findMany({ orderBy: { releasedAt: "asc" } }),
    db.article.findMany({ orderBy: { createdAt: "asc" } }),
    db.contentMedia.findMany({ orderBy: { createdAt: "asc" } }),
    db.analyticsEvent.findMany({ orderBy: { createdAt: "desc" }, take: 10000 }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 5000 }),
  ]);

  // Normalisasi Date ke ISO string agar checksum SHA-256 konsisten saat di-parse ulang
  const data = JSON.parse(
    JSON.stringify({
      permissions,
      roles,
      rolePermissions,
      adminUsers,
      siteSettings,
      systemSettings,
      pages,
      pageSections,
      articleCategories,
      projects,
      projectChangelogs,
      articles,
      contentMedia,
      analyticsEvents,
      auditLogs,
    })
  ) as FullBackupData;

  const checksum = computeBackupChecksum(data);

  const payload: FullBackupPayload = {
    schemaVersion: FULL_BACKUP_SCHEMA_VERSION,
    backupType: "full",
    exportedAt: new Date().toISOString(),
    exportedBy: admin.username,
    appVersion: "1.0.0",
    integrity: {
      algorithm: "sha256",
      checksum,
    },
    counts: {
      permissions: permissions.length,
      roles: roles.length,
      rolePermissions: rolePermissions.length,
      adminUsers: adminUsers.length,
      siteSettings: siteSettings.length,
      systemSettings: systemSettings.length,
      pages: pages.length,
      pageSections: pageSections.length,
      articleCategories: articleCategories.length,
      projects: projects.length,
      projectChangelogs: projectChangelogs.length,
      articles: articles.length,
      contentMedia: contentMedia.length,
      analyticsEvents: analyticsEvents.length,
      auditLogs: auditLogs.length,
    },
    data,
  };

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "security",
    module: "settings",
    action: "cms_full_backup_downloaded",
    details: `Full Backup database diunduh oleh @${admin.username} (${projects.length} proyek, ${articles.length} artikel, ${siteSettings.length} setting, sha256:${checksum.slice(0, 12)}).`,
    actorId: admin.id,
    ipAddress,
    userAgent,
  });

  const dateStamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="jawadev-full-backup-${dateStamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
