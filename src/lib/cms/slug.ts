/**
 * Menghasilkan slug URL yang aman, konsisten, dan SEO-friendly.
 */
export function generateSafeSlug(input: string, fallback = "konten"): string {
  const slug = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 96);

  return slug || fallback;
}
