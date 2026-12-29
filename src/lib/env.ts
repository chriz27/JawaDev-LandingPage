import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("JawaDev"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  APP_TIMEZONE: z.string().min(1).default("Asia/Jakarta"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().optional(),
  DIRECT_URL: z.string().optional(),
  AUTH_SECRET: z.string().optional(),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(24),
  MEDIA_STORAGE_DRIVER: z
    .enum(["local", "vercel_blob", "supabase", "s3"])
    .default("local"),
  MEDIA_MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(10).default(2),
  AUDIT_LOG_RETENTION_DAYS: z.coerce.number().int().min(7).max(3650).default(90),
});

export type AppEnv = z.infer<typeof envSchema>;

export function parseEnv(raw: Record<string, string | undefined>): AppEnv {
  return envSchema.parse(raw);
}

export const appEnv: AppEnv = parseEnv(process.env);
