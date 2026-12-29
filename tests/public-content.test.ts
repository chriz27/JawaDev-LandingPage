import { describe, expect, it } from "vitest";
import { renderSafeMarkdown } from "@/lib/content/markdown";
import { isPubliclyVisible } from "@/lib/public/queries";
import { favoriteSchema } from "@/lib/public/validation";

describe("Fase 3 — Aturan Visibilitas Publik (Anti Kebocoran Draft/Trash)", () => {
  const now = new Date("2026-12-26T12:00:00Z");

  it("menampilkan konten berstatus publish yang tidak terhapus", () => {
    expect(
      isPubliclyVisible({ publishStatus: "publish", deletedAt: null }, now)
    ).toBe(true);
  });

  it("menampilkan konten berstatus schedule yang waktunya sudah lewat", () => {
    expect(
      isPubliclyVisible(
        {
          publishStatus: "schedule",
          scheduledAt: new Date("2026-12-26T11:59:00Z"),
          deletedAt: null,
        },
        now
      )
    ).toBe(true);
  });

  it("menyembunyikan draft, pending, trash, deletedAt, dan schedule masa depan", () => {
    expect(
      isPubliclyVisible({ publishStatus: "draft", deletedAt: null }, now)
    ).toBe(false);
    expect(
      isPubliclyVisible({ publishStatus: "pending", deletedAt: null }, now)
    ).toBe(false);
    expect(
      isPubliclyVisible({ publishStatus: "trash", deletedAt: null }, now)
    ).toBe(false);
    expect(
      isPubliclyVisible({ publishStatus: "publish", deletedAt: now }, now)
    ).toBe(false);
    expect(
      isPubliclyVisible(
        {
          publishStatus: "schedule",
          scheduledAt: new Date("2026-12-26T12:05:00Z"),
          deletedAt: null,
        },
        now
      )
    ).toBe(false);
  });
});

describe("Fase 3 — Sanitasi Markdown & Generator Daftar Isi (TOC)", () => {
  it("menghapus script, event handler inline, dan URL javascript:", () => {
    const dirty = `
## Judul Aman
<script>alert('xss')</script>
<img src="x" onerror="alert(1)" />
<a href="javascript:alert(2)">Klik Berbahaya</a>
<a href="https://jawadev.id">Tautan Aman</a>
`;
    const { html, toc } = renderSafeMarkdown(dirty);

    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("javascript:");
    expect(html).toContain('rel="noopener noreferrer"');
    expect(toc).toEqual([
      { id: "judul-aman", text: "Judul Aman", level: 2 },
    ]);
  });

  it("membuat ID unik untuk heading h2/h3 duplikat", () => {
    const md = "## Langkah\n\n### Detail\n\n## Langkah\n";
    const { toc } = renderSafeMarkdown(md);
    expect(toc).toEqual([
      { id: "langkah", text: "Langkah", level: 2 },
      { id: "detail", text: "Detail", level: 3 },
      { id: "langkah-2", text: "Langkah", level: 2 },
    ]);
  });
});

describe("Fase 3 — Validasi Endpoint Favorit Publik", () => {
  it("menerima payload favorit yang valid dan menolak tipe/aksi tidak dikenal", () => {
    expect(
      favoriteSchema.safeParse({
        targetType: "project",
        targetId: "proj_123",
        action: "add",
      }).success
    ).toBe(true);

    expect(
      favoriteSchema.safeParse({
        targetType: "user",
        targetId: "123",
        action: "add",
      }).success
    ).toBe(false);
  });
});
