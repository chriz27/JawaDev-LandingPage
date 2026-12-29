import { revalidateTag, unstable_cache } from "next/cache";

export const PUBLIC_CONTENT_CACHE_TAG = "public-content";

/**
 * Menghapus cache publik secara aman setelah admin mengubah konten/pengaturan CMS.
 */
export function revalidatePublicContent(): void {
  try {
    revalidateTag(PUBLIC_CONTENT_CACHE_TAG);
  } catch {
    // Aman di luar konteks Next.js request (mis. unit test / CLI seed)
  }
}

/**
 * Membungkus query baca publik dengan Next.js Data Cache (TTL singkat + tag invalidation).
 * Tetap aman dijalankan di luar runtime Next.js (mis. Vitest).
 */
export function createPublicCachedFn<T>(
  fn: () => Promise<T>,
  keyParts: string[],
  revalidateSeconds = 30
): () => Promise<T> {
  return async () => {
    try {
      const cached = unstable_cache(fn, keyParts, {
        revalidate: revalidateSeconds,
        tags: [PUBLIC_CONTENT_CACHE_TAG],
      });
      return await cached();
    } catch {
      return await fn();
    }
  };
}
