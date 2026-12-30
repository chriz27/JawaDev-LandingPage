import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { put } from "@vercel/blob";
import { appEnv } from "@/lib/env";

const ALLOWED_IMAGE_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const ALLOWED_PDF_MIME = "application/pdf";

export function hasValidPdfMagicBytes(buffer: Uint8Array): boolean {
  if (buffer.length < 5) return false;
  return (
    buffer[0] === 0x25 && // %
    buffer[1] === 0x50 && // P
    buffer[2] === 0x44 && // D
    buffer[3] === 0x46 && // F
    buffer[4] === 0x2d // -
  );
}

export interface MediaValidationResult {
  valid: boolean;
  error?: string;
  extension?: string;
}

/**
 * Validasi magic bytes untuk memastikan isi file benar-benar JPEG, PNG, atau WebP
 * (mencegah upload file eksekusi / HTML / SVG yang menyamar sebagai gambar).
 */
export function hasValidImageMagicBytes(
  buffer: Uint8Array,
  mimeType: string
): boolean {
  if (buffer.length < 12) return false;

  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mimeType === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }

  if (mimeType === "image/webp") {
    const riff = String.fromCharCode(buffer[0], buffer[1], buffer[2], buffer[3]);
    const webp = String.fromCharCode(
      buffer[8],
      buffer[9],
      buffer[10],
      buffer[11]
    );
    return riff === "RIFF" && webp === "WEBP";
  }

  return false;
}

export function validateMediaFile(params: {
  mimeType: string;
  sizeBytes: number;
  buffer: Uint8Array;
  maxUploadMb?: number;
  allowPdf?: boolean;
}): MediaValidationResult {
  if (params.allowPdf && params.mimeType === ALLOWED_PDF_MIME) {
    const maxPdfMb = Math.max(5, params.maxUploadMb ?? 5);
    const maxPdfBytes = maxPdfMb * 1024 * 1024;
    if (params.sizeBytes <= 0 || params.sizeBytes > maxPdfBytes) {
      return {
        valid: false,
        error: `Ukuran file PDF harus di antara 1 byte hingga ${maxPdfMb} MB.`,
      };
    }
    if (!hasValidPdfMagicBytes(params.buffer)) {
      return {
        valid: false,
        error: "Isi file tidak valid sebagai dokumen PDF (%PDF-).",
      };
    }
    return { valid: true, extension: "pdf" };
  }

  const maxMb = params.maxUploadMb ?? appEnv.MEDIA_MAX_UPLOAD_MB;
  const maxBytes = maxMb * 1024 * 1024;

  const extension = ALLOWED_IMAGE_MIME_TO_EXT[params.mimeType];
  if (!extension) {
    return {
      valid: false,
      error: params.allowPdf
        ? "Format file tidak diizinkan. Hanya JPG, PNG, WebP, atau PDF yang diterima."
        : "Format file tidak diizinkan. Hanya JPG, PNG, dan WebP yang diterima.",
    };
  }

  if (params.sizeBytes <= 0 || params.sizeBytes > maxBytes) {
    return {
      valid: false,
      error: `Ukuran file harus di antara 1 byte hingga ${maxMb} MB.`,
    };
  }

  if (!hasValidImageMagicBytes(params.buffer, params.mimeType)) {
    return {
      valid: false,
      error: "Isi file tidak cocok dengan format gambar yang diizinkan.",
    };
  }

  return { valid: true, extension };
}

export function getStorageHealthStatus(): {
  driver: string;
  configured: boolean;
  note: string;
} {
  const driver = appEnv.MEDIA_STORAGE_DRIVER;
  if (driver === "vercel_blob") {
    const ok = Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
    return {
      driver,
      configured: ok,
      note: ok
        ? "Vercel Blob siap (BLOB_READ_WRITE_TOKEN terdeteksi)."
        : "BLOB_READ_WRITE_TOKEN belum terpasang — hubungkan Blob Store (Public) di Vercel Dashboard → Storage.",
    };
  }
  if (driver === "supabase") {
    const ok = Boolean(
      process.env.SUPABASE_URL?.trim() &&
        process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    );
    return {
      driver,
      configured: ok,
      note: ok
        ? "Supabase Storage siap."
        : "SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY belum diatur.",
    };
  }
  const isProd = process.env.NODE_ENV === "production";
  return {
    driver,
    configured: !isProd,
    note: isProd
      ? "Driver 'local' tidak didukung di Vercel production — ganti MEDIA_STORAGE_DRIVER ke 'vercel_blob' atau 'supabase'."
      : "Penyimpanan lokal aktif (development).",
  };
}

export async function saveMediaFile(params: {
  buffer: Buffer;
  mimeType: string;
  extension: string;
}): Promise<{ driver: string; path: string; url: string }> {
  const safeFileName = `${crypto.randomUUID()}.${params.extension}`;
  const driver = appEnv.MEDIA_STORAGE_DRIVER;

  if (driver === "vercel_blob") {
    const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
    if (!token) {
      throw new Error(
        "BLOB_READ_WRITE_TOKEN belum diatur untuk driver vercel_blob."
      );
    }
    const blob = await put(`jawadev/${safeFileName}`, params.buffer, {
      access: "public",
      contentType: params.mimeType,
      token,
      addRandomSuffix: false,
    });
    return {
      driver: "vercel_blob",
      path: blob.pathname || `jawadev/${safeFileName}`,
      url: blob.url,
    };
  }

  if (driver === "supabase") {
    const baseUrl = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "jawadev-media";
    if (!baseUrl || !serviceKey) {
      throw new Error(
        "SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY belum diatur."
      );
    }
    const objectPath = `uploads/${safeFileName}`;
    const res = await fetch(
      `${baseUrl.replace(/\/$/, "")}/storage/v1/object/${bucket}/${objectPath}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": params.mimeType,
          "x-upsert": "false",
        },
        body: new Uint8Array(params.buffer),
      }
    );
    if (!res.ok) {
      throw new Error("Gagal mengunggah gambar ke Supabase Storage.");
    }
    const publicUrl = `${baseUrl.replace(/\/$/, "")}/storage/v1/object/public/${bucket}/${objectPath}`;
    return {
      driver: "supabase",
      path: objectPath,
      url: publicUrl,
    };
  }

  // Default: penyimpanan lokal (khusus development)
  const uploadDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadDir, { recursive: true });
  const targetPath = path.join(uploadDir, safeFileName);
  await fs.writeFile(targetPath, params.buffer);

  return {
    driver: "local",
    path: `public/uploads/${safeFileName}`,
    url: `/uploads/${safeFileName}`,
  };
}
