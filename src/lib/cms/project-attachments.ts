import { z } from "zod";

export const MAX_PROJECT_ATTACHMENTS = 10;

export type ProjectAttachmentKind = "image" | "pdf";

export interface ProjectAttachmentItem {
  id: string;
  kind: ProjectAttachmentKind;
  url: string;
  title: string;
  sizeBytes?: number;
}

export const projectAttachmentItemSchema = z.object({
  id: z.string().trim().min(1).max(80),
  kind: z.enum(["image", "pdf"]),
  url: z
    .string()
    .trim()
    .min(1, "URL lampiran wajib diisi.")
    .max(500)
    .refine(
      (val) => {
        if (val.startsWith("/")) return !val.startsWith("//");
        try {
          const parsed = new URL(val);
          return parsed.protocol === "http:" || parsed.protocol === "https:";
        } catch {
          return false;
        }
      },
      { message: "URL lampiran harus http(s):// atau path lokal yang valid." }
    ),
  title: z.string().trim().max(120).optional().default(""),
  sizeBytes: z.number().int().nonnegative().optional(),
});

export const projectAttachmentsArraySchema = z
  .array(projectAttachmentItemSchema)
  .max(
    MAX_PROJECT_ATTACHMENTS,
    `Maksimal ${MAX_PROJECT_ATTACHMENTS} file screenshot/dokumentasi PDF per proyek.`
  );

export function inferAttachmentKindFromUrl(url: string): ProjectAttachmentKind {
  const clean = url.split(/[?#]/)[0]?.toLowerCase() ?? "";
  return clean.endsWith(".pdf") ? "pdf" : "image";
}

export function formatFileSizeLabel(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
