import { z } from "zod";

export const createAdminUserSchema = z.object({
  name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(80),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9._-]{3,32}$/,
      "Username harus 3-32 karakter (huruf kecil, angka, titik, underscore, tanda hubung)."
    ),
  email: z.string().trim().toLowerCase().email("Format email tidak valid."),
  password: z
    .string()
    .min(6, "Kata sandi minimal 6 karakter.")
    .max(128, "Kata sandi maksimal 128 karakter."),
  roleSlug: z.enum(["superadmin", "admin", "moderator", "editor"]),
});

export type PasswordStrengthLevel =
  | "empty"
  | "too_short"
  | "weak"
  | "medium"
  | "strong"
  | "very_strong";

export interface PasswordStrengthResult {
  level: PasswordStrengthLevel;
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  checks: {
    minLength: boolean;
    hasMixedCase: boolean;
    hasNumber: boolean;
    hasSymbolOrLong: boolean;
  };
}

export function evaluatePasswordStrength(
  password: string
): PasswordStrengthResult {
  const checks = {
    minLength: password.length >= 6,
    hasMixedCase: /[a-z]/.test(password) && /[A-Z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSymbolOrLong: /[^A-Za-z0-9]/.test(password) || password.length >= 10,
  };

  if (!password) {
    return { level: "empty", score: 0, label: "", checks };
  }

  if (!checks.minLength) {
    return {
      level: "too_short",
      score: 1,
      label: "Terlalu Pendek (min. 6 karakter)",
      checks,
    };
  }

  let points = 1; // sudah >= 6 karakter
  if (checks.hasMixedCase) points += 1;
  if (checks.hasNumber) points += 1;
  if (checks.hasSymbolOrLong) points += 1;

  if (points <= 1) {
    return { level: "weak", score: 1, label: "Lemah", checks };
  }
  if (points === 2) {
    return { level: "medium", score: 2, label: "Cukup", checks };
  }
  if (points === 3) {
    return { level: "strong", score: 3, label: "Kuat (Strong)", checks };
  }
  return {
    level: "very_strong",
    score: 4,
    label: "Sangat Kuat (Very Strong)",
    checks,
  };
}

export const updateAdminUserSchema = z.object({
  roleSlug: z.enum(["superadmin", "admin", "moderator", "editor"]).optional(),
  isActive: z.boolean().optional(),
  action: z.enum(["reset_password", "reset_sso", "reset_2fa"]).optional(),
  newPassword: z
    .string()
    .min(6, "Kata sandi baru minimal 6 karakter.")
    .max(128, "Kata sandi baru maksimal 128 karakter.")
    .optional(),
});

/**
 * Proteksi khusus Superadmin (PRD 5.9):
 * - Admin tidak boleh menonaktifkan atau menurunkan role dirinya sendiri.
 * - Tidak boleh menonaktifkan atau menurunkan role Superadmin aktif terakhir.
 */
export function validateAdminModification(params: {
  actorId: string;
  targetId: string;
  targetCurrentRoleSlug: string;
  targetCurrentActive: boolean;
  nextRoleSlug?: string;
  nextActive?: boolean;
  activeSuperadminCount: number;
}): { allowed: boolean; error?: string } {
  const isSelf = params.actorId === params.targetId;
  const demoting =
    params.nextRoleSlug !== undefined &&
    params.nextRoleSlug !== params.targetCurrentRoleSlug;
  const deactivating = params.nextActive === false;

  if (isSelf && (demoting || deactivating)) {
    return {
      allowed: false,
      error: "Anda tidak dapat menonaktifkan atau mengubah peran akun Anda sendiri.",
    };
  }

  const isTargetActiveSuperadmin =
    params.targetCurrentRoleSlug === "superadmin" && params.targetCurrentActive;

  if (
    isTargetActiveSuperadmin &&
    (deactivating || (params.nextRoleSlug && params.nextRoleSlug !== "superadmin")) &&
    params.activeSuperadminCount <= 1
  ) {
    return {
      allowed: false,
      error: "Sistem wajib memiliki minimal satu akun Superadmin aktif.",
    };
  }

  return { allowed: true };
}
