import {
  projectAttachmentsArraySchema,
  type ProjectAttachmentItem,
} from "@/lib/cms/project-attachments";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";

function attachmentKey(projectId: string): string {
  return `project_attachments:${projectId}`;
}

export async function getProjectAttachments(
  projectId: string
): Promise<ProjectAttachmentItem[]> {
  if (!appEnv.DATABASE_URL || !projectId) return [];
  try {
    const db = getDb();
    const row = await db.systemSetting.findUnique({
      where: { key: attachmentKey(projectId) },
    });
    if (!row?.value) return [];
    const parsed = projectAttachmentsArraySchema.safeParse(
      JSON.parse(row.value)
    );
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export async function saveProjectAttachments(
  projectId: string,
  items: ProjectAttachmentItem[]
): Promise<void> {
  if (!appEnv.DATABASE_URL || !projectId) return;
  const db = getDb();
  const safe = projectAttachmentsArraySchema.parse(items);
  if (safe.length === 0) {
    await db.systemSetting.deleteMany({
      where: { key: attachmentKey(projectId) },
    });
    return;
  }
  await db.systemSetting.upsert({
    where: { key: attachmentKey(projectId) },
    update: { value: JSON.stringify(safe) },
    create: { key: attachmentKey(projectId), value: JSON.stringify(safe) },
  });
}
