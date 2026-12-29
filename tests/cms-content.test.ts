import { describe, expect, it } from "vitest";
import { generateSafeSlug } from "@/lib/cms/slug";
import {
  articlePayloadSchema,
  estimateReadingMinutes,
  projectPayloadSchema,
} from "@/lib/cms/validation";
import { validateMediaFile } from "@/lib/cms/media-storage";
import {
  inferAttachmentKindFromUrl,
  projectAttachmentsArraySchema,
} from "@/lib/cms/project-attachments";
import {
  buildProjectDraftFromGithub,
  extractGithubUsernameFromUrl,
  filterImportableRepos,
} from "@/lib/cms/github-import";

describe("Fase 4 — Slug & Validasi Konten CMS", () => {
  it("menghasilkan slug URL yang aman dari judul beragam karakter", () => {
    expect(generateSafeSlug("AksaraCode v1.2 — Belajar HTML!")).toBe(
      "aksaracode-v12-belajar-html"
    );
    expect(generateSafeSlug("   !!!   ", "proyek")).toBe("proyek");
  });

  it("mewajibkan scheduledAt ketika status publikasi adalah schedule", () => {
    const missingSchedule = projectPayloadSchema.safeParse({
      title: "Proyek Uji",
      slug: "proyek-uji",
      summary: "Ringkasan proyek minimal sepuluh karakter.",
      description: "Deskripsi lengkap proyek minimal sepuluh karakter.",
      lifecycleStatus: "rilis",
      publishStatus: "schedule",
      version: "v1.0.0",
    });
    expect(missingSchedule.success).toBe(false);

    const validSchedule = projectPayloadSchema.safeParse({
      title: "Proyek Uji",
      slug: "proyek-uji",
      summary: "Ringkasan proyek minimal sepuluh karakter.",
      description: "Deskripsi lengkap proyek minimal sepuluh karakter.",
      lifecycleStatus: "rilis",
      publishStatus: "schedule",
      version: "v1.0.0",
      scheduledAt: "2026-12-30T10:00:00.000Z",
    });
    expect(validSchedule.success).toBe(true);
  });

  it("menolak URL demo berbahaya (javascript:) pada payload proyek", () => {
    const badUrl = projectPayloadSchema.safeParse({
      title: "Proyek XSS",
      slug: "proyek-xss",
      summary: "Ringkasan proyek minimal sepuluh karakter.",
      description: "Deskripsi lengkap proyek minimal sepuluh karakter.",
      lifecycleStatus: "plan",
      publishStatus: "draft",
      demoUrl: "javascript:alert(1)",
    });
    expect(badUrl.success).toBe(false);
  });

  it("memvalidasi artikel dan menghitung estimasi waktu baca", () => {
    const ok = articlePayloadSchema.safeParse({
      title: "Panduan Deploy Next.js",
      slug: "panduan-deploy-nextjs",
      excerpt: "Ringkasan panduan deploy Next.js ke Vercel gratis.",
      contentRaw: "Ini adalah konten markdown yang cukup panjang untuk artikel.",
      categoryId: "cat_1",
      publishStatus: "draft",
    });
    expect(ok.success).toBe(true);
    expect(estimateReadingMinutes("kata ".repeat(450))).toBe(3);
  });
});

describe("Fase 4 — Keamanan Upload Media (MIME, Ukuran & Magic Bytes)", () => {
  it("menerima PNG valid di bawah 2 MB", () => {
    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const res = validateMediaFile({
      mimeType: "image/png",
      sizeBytes: pngBytes.byteLength,
      buffer: pngBytes,
      maxUploadMb: 2,
    });
    expect(res.valid).toBe(true);
    expect(res.extension).toBe("png");
  });

  it("menolak file SVG atau executable serta file palsu yang magic bytes-nya bukan gambar", () => {
    const fakeJpg = new TextEncoder().encode("<script>alert(1)</script>");
    expect(
      validateMediaFile({
        mimeType: "image/jpeg",
        sizeBytes: fakeJpg.byteLength,
        buffer: fakeJpg,
      }).valid
    ).toBe(false);

    expect(
      validateMediaFile({
        mimeType: "image/svg+xml",
        sizeBytes: fakeJpg.byteLength,
        buffer: fakeJpg,
      }).valid
    ).toBe(false);
  });

  it("menolak file yang melebihi batas ukuran 2 MB", () => {
    const jpgHeader = new Uint8Array(16);
    jpgHeader[0] = 0xff;
    jpgHeader[1] = 0xd8;
    jpgHeader[2] = 0xff;
    const res = validateMediaFile({
      mimeType: "image/jpeg",
      sizeBytes: 3 * 1024 * 1024,
      buffer: jpgHeader,
      maxUploadMb: 2,
    });
    expect(res.valid).toBe(false);
  });

  it("menerima dokumen PDF valid saat allowPdf aktif dan membatasi lampiran proyek maksimal 10 file", () => {
    const pdfBytes = new TextEncoder().encode("%PDF-1.7\n1 0 obj\nendobj");
    const okPdf = validateMediaFile({
      mimeType: "application/pdf",
      sizeBytes: pdfBytes.byteLength,
      buffer: pdfBytes,
      allowPdf: true,
    });
    expect(okPdf.valid).toBe(true);
    expect(okPdf.extension).toBe("pdf");

    const blockedPdf = validateMediaFile({
      mimeType: "application/pdf",
      sizeBytes: pdfBytes.byteLength,
      buffer: pdfBytes,
      allowPdf: false,
    });
    expect(blockedPdf.valid).toBe(false);

    expect(inferAttachmentKindFromUrl("https://cdn.jawadev.id/docs/manual.pdf")).toBe("pdf");
    expect(inferAttachmentKindFromUrl("https://cdn.jawadev.id/img/home.webp")).toBe("image");

    const tenItems = Array.from({ length: 10 }, (_, i) => ({
      id: `att_${i}`,
      kind: i === 0 ? ("pdf" as const) : ("image" as const),
      url: i === 0 ? "/uploads/manual.pdf" : `/uploads/ss-${i}.webp`,
      title: `Item ${i + 1}`,
    }));
    expect(projectAttachmentsArraySchema.safeParse(tenItems).success).toBe(true);
    expect(
      projectAttachmentsArraySchema.safeParse([
        ...tenItems,
        { id: "att_11", kind: "image", url: "/uploads/extra.webp", title: "Extra" },
      ]).success
    ).toBe(false);
  });

  it("menyaring repo GitHub hanya yang aktif, publik, dan belum ada di daftar proyek serta mengisi semua field otomatis", () => {
    expect(extractGithubUsernameFromUrl("https://github.com/jawadev")).toBe(
      "jawadev"
    );
    expect(extractGithubUsernameFromUrl("jawadev")).toBe("jawadev");

    const sampleRepos = [
      {
        id: 1,
        name: "kasir-warung",
        fullName: "jawadev/kasir-warung",
        description: "Aplikasi kasir UMKM",
        htmlUrl: "https://github.com/jawadev/kasir-warung",
        homepage: "https://kasir.jawadev.id",
        language: "TypeScript",
        topics: ["nextjs", "tailwind"],
        stargazersCount: 12,
        defaultBranch: "main",
        updatedAt: "2026-12-26T00:00:00Z",
        archived: false,
        disabled: false,
        isPrivate: false,
      },
      {
        id: 2,
        name: "repo-arsip",
        fullName: "jawadev/repo-arsip",
        description: "Sudah diarsipkan",
        htmlUrl: "https://github.com/jawadev/repo-arsip",
        homepage: null,
        language: "JavaScript",
        topics: [],
        stargazersCount: 0,
        defaultBranch: "main",
        updatedAt: "2026-12-26T00:00:00Z",
        archived: true,
        disabled: false,
        isPrivate: false,
      },
      {
        id: 3,
        name: "repo-privat",
        fullName: "jawadev/repo-privat",
        description: "Privat",
        htmlUrl: "https://github.com/jawadev/repo-privat",
        homepage: null,
        language: "TypeScript",
        topics: [],
        stargazersCount: 0,
        defaultBranch: "main",
        updatedAt: "2026-12-26T00:00:00Z",
        archived: false,
        disabled: false,
        isPrivate: true,
      },
      {
        id: 4,
        name: "peta-kuliner",
        fullName: "jawadev/peta-kuliner",
        description: "Direktori kuliner lokal berbasis peta interaktif",
        htmlUrl: "https://github.com/jawadev/peta-kuliner",
        homepage: "https://kuliner.jawadev.id",
        language: "TypeScript",
        topics: ["nextjs", "leaflet"],
        stargazersCount: 8,
        defaultBranch: "main",
        updatedAt: "2026-12-26T00:00:00Z",
        archived: false,
        disabled: false,
        isPrivate: false,
      },
    ];

    const filtered = filterImportableRepos(sampleRepos, [
      {
        slug: "kasir-warung",
        repoLabel: "jawadev/kasir-warung",
        githubUrl: "https://github.com/jawadev/kasir-warung",
      },
    ]);

    expect(filtered).toHaveLength(1);
    expect(filtered[0].fullName).toBe("jawadev/peta-kuliner");

    const draft = buildProjectDraftFromGithub({
      repo: filtered[0],
      languages: ["TypeScript", "CSS"],
      latestVersion: "v1.3.0",
      hasStableRelease: true,
      readmeMd:
        "# Peta Kuliner\n\n## Fitur\n- Pencarian kuliner terdekat\n- Filter kategori halal\n\n## Instalasi\n```bash\nnpm install\n```",
    });

    expect(draft.title).toBe("Peta Kuliner");
    expect(draft.slug).toBe("peta-kuliner");
    expect(draft.repoLabel).toBe("jawadev/peta-kuliner");
    expect(draft.version).toBe("v1.3.0");
    expect(draft.lifecycleStatus).toBe("rilis");
    expect(draft.demoUrl).toBe("https://kuliner.jawadev.id/");
    expect(draft.githubUrl).toBe("https://github.com/jawadev/peta-kuliner");
    expect(draft.techStackText).toContain("TypeScript");
    expect(draft.techStackText).toContain("nextjs");
    expect(draft.featuresText).toContain("Pencarian kuliner terdekat");
    expect(draft.localSetupMd).toContain("npm install");
    expect(draft.thumbnailUrl).toContain("opengraph.githubassets.com");
  });
});
