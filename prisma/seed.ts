import { PrismaClient, type Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  PERMISSION_DEFINITIONS,
  ROLE_DEFAULT_PERMISSIONS,
  type RoleSlug,
} from "../src/lib/auth/permissions";
import { SYSTEM_DEFAULT_SECTIONS } from "../src/lib/cms/sections";
import { renderSafeMarkdown } from "../src/lib/content/markdown";

// Muat file .env lokal secara otomatis saat dijalankan via `tsx prisma/seed.ts`
if (!process.env.DATABASE_URL && typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile(".env");
  } catch {
    // Abaikan jika .env tidak ada (mis. env sudah diset di CI/Vercel)
  }
}

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding JawaDev Portfolio & CMS...");

  // 1. Seed Permissions
  for (const perm of PERMISSION_DEFINITIONS) {
    await prisma.permission.upsert({
      where: { key: perm.key },
      update: { label: perm.label, group: perm.group },
      create: perm,
    });
  }

  // 2. Seed Roles & RolePermissions
  const rolesMeta: Array<{ slug: RoleSlug; name: string; description: string }> = [
    {
      slug: "superadmin",
      name: "Superadmin",
      description:
        "Akses penuh seluruh CMS, konfigurasi, admin, hak akses, log, dan mode maintenance.",
    },
    {
      slug: "admin",
      name: "Admin",
      description:
        "Mengelola proyek, artikel, halaman, pengaturan situs, log, dan mode maintenance.",
    },
    {
      slug: "moderator",
      name: "Moderator",
      description:
        "Mengelola, meninjau, menjadwalkan, dan menerbitkan proyek, artikel, serta halaman.",
    },
    {
      slug: "editor",
      name: "Editor Konten",
      description:
        "Membuat dan mengubah proyek/artikel sebagai draft atau mengajukan review (pending).",
    },
  ];

  const allPermissions = await prisma.permission.findMany();
  const permIdByKey = new Map(allPermissions.map((p) => [p.key, p.id]));

  for (const r of rolesMeta) {
    const role = await prisma.role.upsert({
      where: { slug: r.slug },
      update: { name: r.name, description: r.description },
      create: r,
    });

    const targetKeys = ROLE_DEFAULT_PERMISSIONS[r.slug];
    for (const key of targetKeys) {
      const permissionId = permIdByKey.get(key);
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId,
          },
        },
        update: {},
        create: {
          roleId: role.id,
          permissionId,
        },
      });
    }
  }

  // 3. Seed Superadmin awal (kredensial diambil dari env; wajib eksplisit di production)
  const superadminRole = await prisma.role.findUniqueOrThrow({
    where: { slug: "superadmin" },
  });

  const isProduction = process.env.NODE_ENV === "production";
  const adminName = process.env.SEED_ADMIN_NAME?.trim() || "Arya";
  const adminEmail =
    process.env.SEED_ADMIN_EMAIL?.trim() || "admin@jawadev.local";
  const adminUsername =
    process.env.SEED_ADMIN_USERNAME?.trim().toLowerCase() || "arya";
  const envAdminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();

  const existingAdmin = await prisma.adminUser.findUnique({
    where: { username: adminUsername },
  });

  if (!existingAdmin) {
    if (isProduction && (!envAdminPassword || envAdminPassword.length < 6)) {
      throw new Error(
        "SEED_ADMIN_PASSWORD (min. 6 karakter) wajib diset saat menjalankan seed di production."
      );
    }
    const adminPassword = envAdminPassword || "JawaDevAdmin2026!";
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await prisma.adminUser.create({
      data: {
        name: adminName,
        username: adminUsername,
        email: adminEmail,
        passwordHash,
        bio: "Lead Developer JawaDev — Membangun aplikasi web modern yang ramah pemula dan siap produksi.",
        avatarUrl: null,
        roleId: superadminRole.id,
        isActive: true,
      },
    });
    console.log(`Superadmin awal dibuat: @${adminUsername} (${adminEmail})`);
  } else {
    console.log(`Superadmin @${adminUsername} sudah ada, dilewati.`);
  }

  // 4. Seed Kategori Artikel default (PRD 4.3)
  const categories = [
    { name: "Panduan Pemula", slug: "panduan-pemula", sortOrder: 1 },
    { name: "Bedah Kode", slug: "bedah-kode", sortOrder: 2 },
    { name: "Deploy & Tips", slug: "deploy-tips", sortOrder: 3 },
    { name: "Desain UI", slug: "desain-ui", sortOrder: 4 },
  ];
  for (const cat of categories) {
    await prisma.articleCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, sortOrder: cat.sortOrder },
      create: cat,
    });
  }

  // 5. Seed Pengaturan Dasar Situs, SEO & Sistem (idempoten, tidak menimpa nilai eksisting)
  const defaultSiteSettings = [
    { key: "site_name", value: "JawaDev", group: "identity" },
    { key: "studio_name", value: "JawaDev Open-Source Lab", group: "identity" },
    {
      key: "tagline",
      value: "Bangun & Pelajari WebApp Nyata Bersama JawaDev",
      group: "identity",
    },
    { key: "logo_url", value: "/images/brand/jawadev-logo.png", group: "identity" },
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
  for (const s of defaultSiteSettings) {
    await prisma.siteSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  const defaultSystemSettings = [
    { key: "maintenance_mode", value: "false" },
    {
      key: "maintenance_message",
      value:
        "Kami sedang melakukan pemeliharaan terjadwal untuk meningkatkan performa dan keamanan layanan.",
    },
    { key: "audit_log_enabled", value: "true" },
    { key: "audit_log_retention_days", value: "90" },
  ];
  for (const s of defaultSystemSettings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // 6. Seed Halaman Beranda & 9 Section Bawaan Sistem (Navbar, 7 Section Konten, Footer)
  const homePage = await prisma.page.upsert({
    where: { slug: "home" },
    update: {},
    create: {
      slug: "home",
      title: "Beranda JawaDev",
      isActive: true,
    },
  });

  for (const def of SYSTEM_DEFAULT_SECTIONS) {
    await prisma.pageSection.upsert({
      where: {
        pageId_key: {
          pageId: homePage.id,
          key: def.key,
        },
      },
      update: {},
      create: {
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
  console.log(
    `Halaman beranda & ${SYSTEM_DEFAULT_SECTIONS.length} section bawaan sistem terverifikasi.`
  );

  // 7. Seed Konten Demo (OPT-IN EKSPLISIT via SEED_DEMO_CONTENT=true agar seed rilis selalu bersih)
  const shouldSeedDemo = process.env.SEED_DEMO_CONTENT === "true";

  if (shouldSeedDemo) {
    const adminUser = await prisma.adminUser.findUniqueOrThrow({
      where: { username: adminUsername },
    });

    const demoProjects = [
      {
        title: "AksaraCode",
        slug: "aksaracode",
        repoLabel: "jawadev/aksaracode",
        summary:
          "Playground belajar HTML & CSS interaktif berbahasa Indonesia. Ketik kode di kiri, lihat hasilnya langsung di kanan tanpa instalasi apa pun.",
        description:
          "AksaraCode dirancang untuk membantu pelajar dan pemula memahami hubungan antara struktur HTML dan gaya CSS secara langsung di browser tanpa setup yang rumit.",
        featuresJson: [
          {
            title: "Pratinjau Real-Time",
            description: "Render instan di sandbox iframe tanpa reload halaman.",
          },
          {
            title: "Komentar Bahasa Indonesia",
            description: "Penjelasan ringkas dan ramah pemula pada setiap contoh.",
          },
        ],
        techStackJson: ["HTML5", "Vanilla JS", "Tailwind CSS"],
        lifecycleStatus: "rilis" as const,
        publishStatus: "publish" as const,
        version: "v1.2.0",
        demoUrl: "https://aksaracode.vercel.app",
        githubUrl: "https://github.com/jawadev/aksaracode",
        localSetupMd:
          "git clone https://github.com/jawadev/aksaracode.git\ncd aksaracode\nnpx serve .",
        favoritesCount: 48,
        publishedAt: new Date("2026-12-20T08:00:00Z"),
      },
      {
        title: "KasirWarung Lite",
        slug: "kasirwarung-lite",
        repoLabel: "jawadev/kasirwarung",
        summary:
          "Aplikasi kasir & catatan stok harian super ringan untuk warung dan UMKM. Data tersimpan aman di browser dan tetap jalan tanpa internet.",
        description:
          "KasirWarung Lite membantu pelaku usaha mikro mencatat transaksi harian, stok barang, dan ringkasan omzet dengan antarmuka sederhana.",
        featuresJson: [
          {
            title: "Mode Offline-First",
            description: "Tetap berjalan meski koneksi internet terputus.",
          },
          {
            title: "Ekspor Ringkasan Harian",
            description: "Unduh catatan transaksi harian dalam satu klik.",
          },
        ],
        techStackJson: ["PWA Offline", "Tailwind CSS", "TypeScript"],
        lifecycleStatus: "rilis" as const,
        publishStatus: "publish" as const,
        version: "v2.0.1",
        demoUrl: "https://kasirwarung-lite.vercel.app",
        githubUrl: "https://github.com/jawadev/kasirwarung",
        localSetupMd:
          "git clone https://github.com/jawadev/kasirwarung.git\ncd kasirwarung\nnpm install && npm run dev",
        favoritesCount: 64,
        publishedAt: new Date("2026-12-18T08:00:00Z"),
      },
      {
        title: "JadwalKuliah Sync",
        slug: "jadwalkuliah-sync",
        repoLabel: "jawadev/jadwal-sync",
        summary:
          "Pengatur jadwal kuliah dan pengingat tugas mingguan dengan dukungan ekspor otomatis ke kalender ponsel.",
        description:
          "Membantu mahasiswa mengelola jadwal mata kuliah, ruang kelas, dan tenggat tugas dalam tampilan kalender yang rapi di mobile maupun desktop.",
        featuresJson: [
          {
            title: "Ekspor ICS Kalender",
            description: "Sinkron cepat ke Google Calendar & Apple Calendar.",
          },
        ],
        techStackJson: ["Next.js", "ICS Export", "Tailwind CSS"],
        lifecycleStatus: "update" as const,
        publishStatus: "publish" as const,
        version: "v1.4-beta",
        githubUrl: "https://github.com/jawadev/jadwal-sync",
        localSetupMd:
          "git clone https://github.com/jawadev/jadwal-sync.git\ncd jadwal-sync\nnpm install && npm run dev",
        favoritesCount: 37,
        publishedAt: new Date("2026-12-15T08:00:00Z"),
      },
      {
        title: "ReadmeGen ID",
        slug: "readmegen-id",
        repoLabel: "jawadev/readmegen-id",
        summary:
          "Bikin file README.md GitHub yang rapi dalam hitungan detik dengan template ramah pemula.",
        description:
          "Generator README interaktif berbahasa Indonesia dan Inggris yang membantu developer mendokumentasikan proyek open-source dengan cepat.",
        featuresJson: [
          {
            title: "Pratinjau Markdown Instan",
            description: "Lihat hasil README sebelum diunduh.",
          },
        ],
        techStackJson: ["TypeScript", "Markdown", "Tailwind CSS"],
        lifecycleStatus: "progres" as const,
        publishStatus: "publish" as const,
        version: "v0.8.4",
        githubUrl: "https://github.com/jawadev/readmegen-id",
        favoritesCount: 29,
        publishedAt: new Date("2026-12-12T08:00:00Z"),
      },
      {
        title: "JawaUI Kit",
        slug: "jawaui-kit",
        repoLabel: "jawadev/jawaui-kit",
        summary:
          "Pustaka komponen UI siap salin bernuansa modern Nusantara untuk HTML statis maupun Next.js.",
        description:
          "Kumpulan komponen tombol, lencana status, kartu, dan navigasi dengan kontras aksesibel untuk mode terang dan gelap.",
        featuresJson: [
          {
            title: "Token Light & Dark",
            description: "Konsisten dengan sistem desain JawaDev.",
          },
        ],
        techStackJson: ["Design System", "Tailwind CSS", "A11y"],
        lifecycleStatus: "plan" as const,
        publishStatus: "publish" as const,
        version: "Roadmap",
        favoritesCount: 21,
        publishedAt: new Date("2026-12-05T08:00:00Z"),
      },
    ];

    for (const proj of demoProjects) {
      const saved = await prisma.project.upsert({
        where: { slug: proj.slug },
        update: {},
        create: {
          ...proj,
          authorId: adminUser.id,
        },
      });

      const existingChangelog = await prisma.projectChangelog.count({
        where: { projectId: saved.id },
      });
      if (existingChangelog === 0) {
        await prisma.projectChangelog.create({
          data: {
            projectId: saved.id,
            version: proj.version,
            title: `Rilis ${proj.version}`,
            notes: "Pembaruan stabilitas, mode gelap, dan perbaikan responsif mobile.",
            releasedAt: proj.publishedAt,
          },
        });
      }
    }

    const catPanduan = await prisma.articleCategory.findUniqueOrThrow({
      where: { slug: "panduan-pemula" },
    });
    const catDeploy = await prisma.articleCategory.findUniqueOrThrow({
      where: { slug: "deploy-tips" },
    });

    const demoArticles = [
      {
        title: "Cara Meracik Portofolio Modern dengan Next.js & Tailwind CSS",
        slug: "cara-meracik-portofolio-modern-nextjs-tailwind",
        excerpt:
          "Langkah praktis menyusun portofolio open-source yang ringan, mendukung mode malam, dan langsung siap deploy gratis ke Vercel.",
        contentRaw: `## 1. Kenapa Memilih Next.js + Tailwind CSS?\n\nBagi pemula yang ingin membangun portofolio sekaligus CMS yang aman, Next.js memberikan server-side rendering untuk SEO optimal tanpa harus mengelola server terpisah.\n\n## 2. Mengatur Token Warna Terang & Gelap\n\nSimpan seluruh palet warna di satu file \`globals.css\` menggunakan CSS Custom Properties agar konsisten di seluruh komponen:\n\n\`\`\`css\n:root {\n  --primary: #0a1f44;\n  --secondary: #1d63ed;\n}\n\`\`\`\n\n## 3. Poin Penting Sebelum Deploy ke Vercel\n\n- Pastikan seluruh kredensial disimpan di Environment Variables, bukan di kode.\n- Uji tampilan desktop dan mobile sebelum mempublikasikan.\n- Jalankan \`npm run build\` secara lokal untuk memastikan tidak ada error tipe.`,
        contentHtml: "",
        tagsJson: ["NextJS", "Tailwind", "Pemula"],
        readingMinutes: 5,
        favoritesCount: 36,
        publishStatus: "publish" as const,
        publishedAt: new Date("2026-12-22T08:00:00Z"),
        categoryId: catPanduan.id,
      },
      {
        title: "Checklist Deploy Proyek Open-Source ke Vercel dalam 3 Menit",
        slug: "checklist-deploy-proyek-open-source-ke-vercel",
        excerpt:
          "Mulai dari merapikan file .env.example, menghubungkan database PostgreSQL gratis di Supabase/Neon, hingga memverifikasi build produksi.",
        contentRaw: `## 1. Siapkan Environment Variables\n\nJangan pernah mengunggah file \`.env\` asli ke GitHub. Cukup sertakan \`.env.example\` sebagai panduan konfigurasi.\n\n## 2. Verifikasi Build Lokal\n\nJalankan perintah berikut sebelum push ke repositori:\n\n\`\`\`bash\nnpm run typecheck\nnpm run lint\nnpm run build\n\`\`\`\n\n## 3. Hubungkan ke Vercel\n\nImpor repositori GitHub Anda di dashboard Vercel, tempel variabel environment, lalu klik **Deploy**.`,
        contentHtml: "",
        tagsJson: ["Vercel", "GitHub", "Deploy"],
        readingMinutes: 4,
        favoritesCount: 28,
        publishStatus: "publish" as const,
        publishedAt: new Date("2026-12-14T08:00:00Z"),
        categoryId: catDeploy.id,
      },
    ];

    for (const art of demoArticles) {
      const rendered = renderSafeMarkdown(art.contentRaw);
      await prisma.article.upsert({
        where: { slug: art.slug },
        update: {},
        create: {
          ...art,
          contentHtml: rendered.html,
          authorId: adminUser.id,
        },
      });
    }
    console.log("Konten demo development berhasil diseed.");
  }

  console.log("Seeding selesai.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
