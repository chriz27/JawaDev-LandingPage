import { z } from "zod";

const optionalSafeUrl = z
  .string()
  .trim()
  .max(255)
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
    { message: "URL harus diawali http:// atau https://." }
  );

const optionalEmail = z
  .string()
  .trim()
  .max(120)
  .optional()
  .default("")
  .refine(
    (val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
    { message: "Format email tidak valid." }
  );

const optionalBoolString = z
  .enum(["true", "false"])
  .optional()
  .default("true");

export const siteSettingsSchema = z.object({
  site_name: z.string().trim().min(2, "Nama website minimal 2 karakter.").max(80),
  studio_name: z.string().trim().max(120).optional().default(""),
  logo_url: optionalSafeUrl,
  site_url: optionalSafeUrl,
  contact_email: optionalEmail,
  contact_whatsapp: z
    .string()
    .trim()
    .max(30)
    .optional()
    .default("")
    .refine(
      (val) => !val || /^[0-9+\-\s()]{6,25}$/.test(val),
      { message: "Format nomor WhatsApp tidak valid." }
    ),
  tagline: z.string().trim().max(200).optional().default(""),
  social_instagram: optionalSafeUrl,
  social_youtube: optionalSafeUrl,
  social_x: optionalSafeUrl,
  social_reddit: optionalSafeUrl,
  social_github: optionalSafeUrl,
  social_tiktok: optionalSafeUrl,
  social_facebook: optionalSafeUrl,
  social_discord: optionalSafeUrl,
  social_telegram: optionalSafeUrl,
  social_whatsapp: optionalSafeUrl,
  social_gmail: optionalEmail,
  social_linkedin: optionalSafeUrl,
  seo_meta_title: z.string().trim().max(120).optional().default(""),
  seo_meta_description: z.string().trim().max(300).optional().default(""),
  seo_keywords: z.string().trim().max(255).optional().default(""),
  seo_google_verification: z.string().trim().max(120).optional().default(""),
  seo_allow_index: optionalBoolString,
  seo_enable_og: optionalBoolString,
  seo_enable_sitemap: optionalBoolString,
  seo_enable_jsonld: optionalBoolString,
});

export type SiteSettingsInput = z.infer<typeof siteSettingsSchema>;

export const SITE_SETTING_GROUPS: Record<
  keyof SiteSettingsInput,
  "identity" | "social" | "seo"
> = {
  site_name: "identity",
  studio_name: "identity",
  logo_url: "identity",
  site_url: "identity",
  contact_email: "identity",
  contact_whatsapp: "identity",
  tagline: "identity",
  social_instagram: "social",
  social_youtube: "social",
  social_x: "social",
  social_reddit: "social",
  social_github: "social",
  social_tiktok: "social",
  social_facebook: "social",
  social_discord: "social",
  social_telegram: "social",
  social_whatsapp: "social",
  social_gmail: "social",
  social_linkedin: "social",
  seo_meta_title: "seo",
  seo_meta_description: "seo",
  seo_keywords: "seo",
  seo_google_verification: "seo",
  seo_allow_index: "seo",
  seo_enable_og: "seo",
  seo_enable_sitemap: "seo",
  seo_enable_jsonld: "seo",
};
