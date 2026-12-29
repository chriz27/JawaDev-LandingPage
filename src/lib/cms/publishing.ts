import crypto from "crypto";
import { getDb } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";

/**
 * Perbandingan konstan untuk CRON_SECRET agar aman dari timing attack.
 */
export function verifyCronSecret(
  authHeader: string | null,
  expectedSecret: string | undefined
): boolean {
  if (!authHeader || !expectedSecret || expectedSecret.length < 8) {
    return false;
  }
  const prefix = "Bearer ";
  if (!authHeader.startsWith(prefix)) {
    return false;
  }
  const provided = authHeader.slice(prefix.length);
  const a = Buffer.from(provided);
  const b = Buffer.from(expectedSecret);
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Mempromosikan seluruh proyek dan artikel berstatus `schedule`
 * yang `scheduledAt <= now` menjadi `publish`, serta mencatat audit log.
 */
export async function promoteScheduledContent(
  now = new Date(),
  actorId?: string | null
): Promise<{ promotedProjects: number; promotedArticles: number }> {
  const db = getDb();

  const [dueProjects, dueArticles] = await Promise.all([
    db.project.findMany({
      where: {
        publishStatus: "schedule",
        deletedAt: null,
        scheduledAt: { lte: now },
      },
      select: { id: true, title: true, scheduledAt: true },
    }),
    db.article.findMany({
      where: {
        publishStatus: "schedule",
        deletedAt: null,
        scheduledAt: { lte: now },
      },
      select: { id: true, title: true, scheduledAt: true },
    }),
  ]);

  for (const proj of dueProjects) {
    await db.project.update({
      where: { id: proj.id },
      data: {
        publishStatus: "publish",
        publishedAt: proj.scheduledAt ?? now,
      },
    });
    await logAuditEvent({
      category: "publish",
      level: "info",
      module: "scheduler",
      action: "project_scheduled_published",
      details: `Proyek terjadwal "${proj.title}" otomatis dipublikasikan.`,
      actorId: actorId ?? null,
      targetType: "Project",
      targetId: proj.id,
    });
  }

  for (const art of dueArticles) {
    await db.article.update({
      where: { id: art.id },
      data: {
        publishStatus: "publish",
        publishedAt: art.scheduledAt ?? now,
      },
    });
    await logAuditEvent({
      category: "publish",
      level: "info",
      module: "scheduler",
      action: "article_scheduled_published",
      details: `Artikel terjadwal "${art.title}" otomatis dipublikasikan.`,
      actorId: actorId ?? null,
      targetType: "Article",
      targetId: art.id,
    });
  }

  return {
    promotedProjects: dueProjects.length,
    promotedArticles: dueArticles.length,
  };
}
