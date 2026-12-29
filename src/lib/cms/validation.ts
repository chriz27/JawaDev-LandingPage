import { z } from "zod";
import { projectAttachmentsArraySchema } from "@/lib/cms/project-attachments";

const optionalHttpUrl = z
  .string()
  .trim()
  .optional()
  .default("")
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "URL harus menggunakan format http:// atau https:// yang valid." }
  );

const optionalMediaUrl = z
  .string()
  .trim()
  .optional()
  .default("")
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith("/")) return !val.startsWith("//");
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "URL media tidak valid." }
  );

export const projectPayloadSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Nama proyek minimal 2 karakter.")
      .max(120, "Nama proyek maksimal 120 karakter."),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug hanya boleh huruf kecil, angka, dan tanda hubung."
      )
      .max(100, "Slug proyek maksimal 100 karakter."),
    repoLabel: z
      .string()
      .trim()
      .max(100, "Label repositori maksimal 100 karakter.")
      .optional()
      .default(""),
    summary: z
      .string()
      .trim()
      .min(10, "Ringkasan proyek minimal 10 karakter.")
      .max(400, "Ringkasan proyek maksimal 400 karakter."),
    description: z
      .string()
      .trim()
      .min(10, "Deskripsi proyek minimal 10 karakter.")
      .max(15000, "Deskripsi proyek maksimal 15.000 karakter."),
    features: z
      .array(
        z.object({
          title: z
            .string()
            .trim()
            .min(1, "Judul fitur tidak boleh kosong.")
            .max(
              120,
              "Judul fitur utama maksimal 120 karakter (pisahkan judul dan deskripsi dengan tanda ':')."
            ),
          description: z
            .string()
            .trim()
            .max(300, "Deskripsi tiap fitur maksimal 300 karakter.")
            .optional()
            .default(""),
        })
      )
      .max(20, "Maksimal 20 fitur utama.")
      .default([]),
    techStack: z
      .array(
        z.string().trim().min(1).max(40, "Nama tiap tech stack maksimal 40 karakter.")
      )
      .max(20, "Maksimal 20 tech stack.")
      .default([]),
    lifecycleStatus: z.enum(["rilis", "progres", "update", "plan"]),
    publishStatus: z.enum(["draft", "pending", "schedule", "publish", "trash"]),
    version: z
      .string()
      .trim()
      .min(1, "Versi rilis wajib diisi.")
      .max(32, "Versi rilis maksimal 32 karakter.")
      .default("v0.1.0"),
    demoUrl: optionalHttpUrl,
    githubUrl: optionalHttpUrl,
    localSetupMd: z
      .string()
      .max(5000, "Instruksi menjalankan secara lokal maksimal 5.000 karakter.")
      .optional()
      .default(""),
    thumbnailUrl: optionalMediaUrl,
    attachments: projectAttachmentsArraySchema.optional().default([]),
    scheduledAt: z.string().datetime().nullable().optional(),
  })
  .refine(
    (data) => {
      if (data.publishStatus === "schedule") {
        return Boolean(data.scheduledAt);
      }
      return true;
    },
    {
      message: "Tanggal jadwal publikasi wajib diisi untuk status Schedule.",
      path: ["scheduledAt"],
    }
  );

export const articlePayloadSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(4, "Judul artikel minimal 4 karakter.")
      .max(160, "Judul artikel maksimal 160 karakter."),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Slug hanya boleh huruf kecil, angka, dan tanda hubung."
      )
      .max(120, "Slug artikel maksimal 120 karakter."),
    excerpt: z
      .string()
      .trim()
      .min(10, "Ringkasan artikel minimal 10 karakter.")
      .max(400, "Ringkasan artikel maksimal 400 karakter."),
    contentRaw: z
      .string()
      .trim()
      .min(20, "Isi artikel minimal 20 karakter.")
      .max(100000, "Isi artikel maksimal 100.000 karakter."),
    categoryId: z.string().min(1, "Kategori wajib dipilih."),
    tags: z
      .array(z.string().trim().min(1).max(32, "Tiap tag maksimal 32 karakter."))
      .max(15, "Maksimal 15 tag artikel.")
      .default([]),
    thumbnailUrl: optionalMediaUrl,
    readingMinutes: z.coerce.number().int().min(1).max(120).optional(),
    publishStatus: z.enum(["draft", "pending", "schedule", "publish", "trash"]),
    scheduledAt: z.string().datetime().nullable().optional(),
  })
  .refine(
    (data) => {
      if (data.publishStatus === "schedule") {
        return Boolean(data.scheduledAt);
      }
      return true;
    },
    {
      message: "Tanggal jadwal publikasi wajib diisi untuk status Schedule.",
      path: ["scheduledAt"],
    }
  );

export function estimateReadingMinutes(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}
