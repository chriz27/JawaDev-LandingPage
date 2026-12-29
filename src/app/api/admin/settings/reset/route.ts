import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import { verifyPassword } from "@/lib/auth/password";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import { SYSTEM_DEFAULT_SECTIONS } from "@/lib/cms/sections";
import { getDb } from "@/lib/db";
import { revalidatePublicContent } from "@/lib/public/cache";

export const resetDatabaseSchema = z.object({
  mode: z.enum(["settings_only", "full_wipe"]),
  password: z.string().min(1, "Kata sandi Superadmin wajib diisi."),
  confirmationText: z.string().trim(),
});

const DEFAULT_SITE_SETTINGS = [
  { key: "site_name", value: "JawaDev", group: "identity" },
  { key: "studio_name", value: "JawaDev Open-Source Lab", group: "identity" },
  {
    key: "tagline",
    value: "Bangun & Pelajari WebApp Nyata Bersama JawaDev",
    group: "identity",
  },
  {
    key: "logo_url",
    value: "/images/brand/jawadev-logo.png",
    group: "identity",
  },
  {
    key: "site_url",
    value: process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
    group: "identity",
  },
  { key: "contact_email", value: "halo@jawadev.id", group: "identity" },
  { key: "seo_allow_index", value: "true", group: "seo" },
  { key: "seo_enable_og", value: "true", group: "seo" },
  { key: "seo_enable_sitemap", value: "true", group: "seo" },
  { key: "seo_enable_jsonld", value: "true", group: "seo" },
];

const DEFAULT_SYSTEM_SETTINGS = [
  { key: "maintenance_mode", value: "false" },
  {
    key: "maintenance_message",
    value:
      "Kami sedang melakukan pemeliharaan terjadwal untuk meningkatkan performa dan keamanan layanan.",
  },
  { key: "audit_log_enabled", value: "true" },
  { key: "audit_log_retention_days", value: "90" },
];

const DEFAULT_CATEGORIES = [
  { name: "Panduan Pemula", slug: "panduan-pemula", sortOrder: 1 },
  { name: "Bedah Kode", slug: "bedah-kode", sortOrder: 2 },
  { name: "Deploy & Tips", slug: "deploy-tips", sortOrder: 3 },
  { name: "Desain UI", slug: "desain-ui", sortOrder: 4 },
];

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "Tidak terautentikasi." },
      { status: 401 }
    );
  }

  // Otorisasi ketat: HANYA Superadmin
  if (admin.roleSlug !== "superadmin") {
    return NextResponse.json(
      {
        error:
          "Hanya Superadmin yang memiliki izin untuk menjalankan Reset Setelan atau Hapus Data.",
      },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const parsed = resetDatabaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Parameter reset tidak valid.",
      },
      { status: 400 }
    );
  }

  const { mode, password, confirmationText } = parsed.data;
  const expectedConfirm =
    mode === "full_wipe" ? "HAPUS SEMUA DATA" : "RESET";

  if (confirmationText.toUpperCase() !== expectedConfirm) {
    return NextResponse.json(
      {
        error: `Teks konfirmasi tidak cocok. Ketik persis "${expectedConfirm}".`,
      },
      { status: 400 }
    );
  }

  const db = getDb();
  const { ipAddress, userAgent } = await getRequestMeta();

  // Verifikasi kata sandi Superadmin aktif
  const superadminRecord = await db.adminUser.findUnique({
    where: { id: admin.id },
    select: { id: true, passwordHash: true, isActive: true },
  });

  if (!superadminRecord || !superadminRecord.isActive) {
    return NextResponse.json(
      { error: "Akun Superadmin tidak aktif." },
      { status: 403 }
    );
  }

  const passwordValid = await verifyPassword(
    password,
    superadminRecord.passwordHash
  );
  if (!passwordValid) {
    await logAuditEvent({
      category: "auth",
      level: "security",
      module: "settings",
      action: "cms_reset_password_failed",
      details: `Percobaan ${mode === "full_wipe" ? "Reset & Hapus Semua Data" : "Reset Setelan"} oleh @${admin.username} ditolak karena kata sandi Superadmin salah.`,
      actorId: admin.id,
      ipAddress,
      userAgent,
    });
    return NextResponse.json(
      { error: "Kata sandi Superadmin salah. Perintah dibatalkan." },
      { status: 403 }
    );
  }

  try {
    await db.$transaction(
      async (tx) => {
        if (mode === "full_wipe") {
          // Hapus seluruh data transaksional & konten testing
          await tx.analyticsEvent.deleteMany();
          await tx.loginAttempt.deleteMany();
          await tx.auditLog.deleteMany();
          await tx.projectChangelog.deleteMany();
          await tx.project.deleteMany();
          await tx.article.deleteMany();
          await tx.contentMedia.deleteMany();
          await tx.pageSection.deleteMany();
          await tx.page.deleteMany();
          await tx.siteSetting.deleteMany();
          await tx.systemSetting.deleteMany({
            where: {
              NOT: { key: `admin_security:${admin.id}` },
            },
          });
          // Cabut sesi admin lain (pertahankan sesi Superadmin saat ini)
          await tx.adminSession.deleteMany({
            where: { id: { not: admin.sessionId } },
          });

          // Pulihkan kategori artikel default
          for (const cat of DEFAULT_CATEGORIES) {
            await tx.articleCategory.upsert({
              where: { slug: cat.slug },
              update: { name: cat.name, sortOrder: cat.sortOrder },
              create: cat,
            });
          }
        } else {
          // Mode settings_only: hanya reset pengaturan & susunan section bawaan
          await tx.siteSetting.deleteMany();
          await tx.systemSetting.deleteMany({
            where: {
              NOT: [
                { key: { startsWith: "admin_security:" } },
                { key: { startsWith: "project_attachments:" } },
              ],
            },
          });
          await tx.pageSection.deleteMany();
          await tx.page.deleteMany();
        }

        // Seed ulang pengaturan dasar situs & sistem
        await tx.siteSetting.createMany({
          data: DEFAULT_SITE_SETTINGS,
          skipDuplicates: true,
        });
        await tx.systemSetting.createMany({
          data: DEFAULT_SYSTEM_SETTINGS,
          skipDuplicates: true,
        });

        // Seed ulang halaman Beranda & 9 section bawaan sistem
        const homePage = await tx.page.create({
          data: {
            slug: "home",
            title: "Beranda JawaDev",
            isActive: true,
          },
        });

        for (const def of SYSTEM_DEFAULT_SECTIONS) {
          await tx.pageSection.create({
            data: {
              pageId: homePage.id,
              key: def.key,
              name: def.name,
              type: "system_default",
              position: def.position ?? "main",
              sortOrder: def.sortOrder,
              isActive: true,
              contentJson: def.defaultContent as Prisma.InputJsonValue,
              customHtmlSanitized: null,
            },
          });
        }
      },
      { timeout: 30000 }
    );
  } catch (err) {
    console.error("[cms_reset] transaction error:", err);
    return NextResponse.json(
      {
        error:
          "Reset dibatalkan (transaksi rollback) karena terjadi kesalahan saat memproses database.",
      },
      { status: 500 }
    );
  }

  revalidatePublicContent();

  await logAuditEvent({
    category: "audit_admin",
    level: "security",
    module: "settings",
    action:
      mode === "full_wipe"
        ? "cms_full_wipe_executed"
        : "cms_settings_reset_executed",
    details:
      mode === "full_wipe"
        ? `Reset Total & Hapus Semua Data Testing dijalankan oleh Superadmin @${admin.username}. Pengaturan dan 9 section bawaan dipulihkan ke default.`
        : `Reset Setelan & Section ke default pabrik dijalankan oleh Superadmin @${admin.username}.`,
    actorId: admin.id,
    ipAddress,
    userAgent,
  });

  return NextResponse.json({
    ok: true,
    mode,
    message:
      mode === "full_wipe"
        ? "Seluruh data testing berhasil dihapus dan database dipulihkan ke kondisi bersih siap rilis."
        : "Seluruh pengaturan situs, integrasi, dan 9 section bawaan berhasil direset ke default.",
  });
}
