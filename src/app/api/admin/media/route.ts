import { NextResponse } from "next/server";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { saveMediaFile, validateMediaFile } from "@/lib/cms/media-storage";
import { getDb } from "@/lib/db";
import { logAuditEvent } from "@/lib/audit";

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }

  const canUpload =
    hasPermission(admin.permissions, PERMISSIONS.PROJECTS_WRITE) ||
    hasPermission(admin.permissions, PERMISSIONS.ARTICLES_WRITE) ||
    hasPermission(admin.permissions, PERMISSIONS.SETTINGS_MANAGE);

  if (!canUpload) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin mengunggah media." },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Format form upload tidak valid." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  const allowPdf = formData.get("allowPdf") === "true";
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "File media wajib dipilih." },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const check = validateMediaFile({
    mimeType: file.type,
    sizeBytes: buffer.byteLength,
    buffer,
    allowPdf,
  });

  if (!check.valid || !check.extension) {
    return NextResponse.json(
      { error: check.error ?? "File gambar tidak valid." },
      { status: 400 }
    );
  }

  try {
    const saved = await saveMediaFile({
      buffer,
      mimeType: file.type,
      extension: check.extension,
    });

    const db = getDb();
    const record = await db.contentMedia.create({
      data: {
        driver: saved.driver,
        path: saved.path,
        url: saved.url,
        originalName: file.name.slice(0, 180),
        mimeType: file.type,
        sizeBytes: buffer.byteLength,
        uploadedById: admin.id,
      },
      select: { id: true, url: true, driver: true },
    });

    const { ipAddress, userAgent } = await getRequestMeta();
    await logAuditEvent({
      category: "audit_admin",
      level: "info",
      module: "media",
      action: "media_uploaded",
      details: `Media gambar diunggah (${record.driver}, ${buffer.byteLength} bytes)`,
      actorId: admin.id,
      targetType: "ContentMedia",
      targetId: record.id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ ok: true, media: record }, { status: 201 });
  } catch (err) {
    console.error("[media_upload] error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan media. Periksa konfigurasi penyimpanan media." },
      { status: 500 }
    );
  }
}
