import { z } from "zod";

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Username atau email wajib diisi.")
    .max(120, "Username atau email terlalu panjang."),
  password: z
    .string()
    .min(1, "Kata sandi wajib diisi.")
    .max(128, "Kata sandi terlalu panjang."),
  captchaToken: z.string().max(1024).optional(),
  captchaAnswer: z.string().trim().max(32).optional(),
  recaptchaToken: z.string().max(4096).optional(),
  totpCode: z.string().trim().max(24).optional(),
  backupFileCodes: z.array(z.string().trim().max(24)).max(12).optional(),
  encryptedBackupPayload: z.string().trim().max(4096).optional(),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama tampilan minimal 2 karakter.")
    .max(80, "Nama tampilan maksimal 80 karakter."),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9._-]{3,32}$/,
      "Username hanya boleh huruf kecil, angka, titik, underscore, atau tanda hubung (3-32 karakter)."
    ),
  email: z.string().trim().toLowerCase().email("Format email tidak valid."),
  bio: z
    .string()
    .trim()
    .max(400, "Bio maksimal 400 karakter.")
    .optional()
    .default(""),
  avatarUrl: z
    .string()
    .trim()
    .max(255, "URL avatar terlalu panjang.")
    .optional()
    .default("")
    .refine(
      (val) => {
        if (!val) return true;
        if (val.startsWith("/")) return !val.startsWith("//");
        try {
          const u = new URL(val);
          return u.protocol === "http:" || u.protocol === "https:";
        } catch {
          return false;
        }
      },
      { message: "URL foto profil tidak valid." }
    ),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Kata sandi saat ini wajib diisi."),
    newPassword: z
      .string()
      .min(6, "Kata sandi baru minimal 6 karakter.")
      .max(128, "Kata sandi baru maksimal 128 karakter."),
    confirmPassword: z
      .string()
      .min(1, "Konfirmasi kata sandi wajib diisi."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Konfirmasi kata sandi baru tidak cocok.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "Kata sandi baru tidak boleh sama dengan kata sandi saat ini.",
    path: ["newPassword"],
  });
