import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import {
  clearGeminiQuotaStatus,
  getGeminiQuotaStatus,
  isGeminiQuotaError,
  markGeminiQuotaExhausted,
} from "@/lib/cms/ai-quota";
import { getResolvedIntegrations } from "@/lib/cms/integrations";
import { sanitizeSectionHtml } from "@/lib/cms/sections";

export const maxDuration = 60;

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  const [integrations, quota] = await Promise.all([
    getResolvedIntegrations(),
    getGeminiQuotaStatus(),
  ]);
  const configured = Boolean(
    integrations.geminiAi.enabled && integrations.geminiAi.apiKey
  );
  return NextResponse.json({
    ok: true,
    configured,
    model: integrations.geminiAi.model,
    quotaExhausted: quota.exhausted,
    reason: quota.reason,
    resetAt: quota.resetAt,
  });
}

const generateRequestSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("project"),
    title: z.string().trim().min(2, "Isi judul proyek terlebih dahulu.").max(120),
    slug: z.string().trim().max(120).optional().default(""),
    repoLabel: z.string().trim().max(120).optional().default(""),
    techStack: z.string().trim().max(300).optional().default(""),
    githubUrl: z.string().trim().max(255).optional().default(""),
    summary: z.string().trim().max(300).optional().default(""),
    notes: z.string().trim().max(600).optional().default(""),
    field: z.enum(["summary", "description", "all"]).optional().default("all"),
  }),
  z.object({
    type: z.literal("article"),
    title: z.string().trim().min(3, "Isi judul artikel terlebih dahulu.").max(160),
    slug: z.string().trim().max(160).optional().default(""),
    category: z.string().trim().max(80).optional().default(""),
    tags: z.string().trim().max(255).optional().default(""),
    excerpt: z.string().trim().max(300).optional().default(""),
    notes: z.string().trim().max(800).optional().default(""),
    field: z.enum(["excerpt", "content", "all"]).optional().default("all"),
  }),
  z.object({
    type: z.literal("section_html"),
    sectionName: z.string().trim().max(100).optional().default(""),
    instruction: z
      .string()
      .trim()
      .min(5, "Tuliskan instruksi desain/konten HTML minimal 5 karakter.")
      .max(1000),
  }),
]);

function extractJsonBlock(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<
      string,
      unknown
    >;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = generateRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Permintaan generate tidak valid." },
      { status: 400 }
    );
  }

  const req = parsed.data;
  const requiredPerm =
    req.type === "project"
      ? PERMISSIONS.PROJECTS_WRITE
      : req.type === "article"
        ? PERMISSIONS.ARTICLES_WRITE
        : PERMISSIONS.PAGES_CUSTOM_HTML;
  if (!hasPermission(admin.permissions, requiredPerm)) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin menggunakan generator konten AI." },
      { status: 403 }
    );
  }

  const [integrations, quotaStatus] = await Promise.all([
    getResolvedIntegrations(),
    getGeminiQuotaStatus(),
  ]);
  const gem = integrations.geminiAi;
  if (!gem.enabled || !gem.apiKey) {
    return NextResponse.json(
      {
        error:
          "Gemini API belum aktif atau API Key belum diisi. Atur terlebih dahulu di menu Pengaturan → Google AI Studio (Gemini API).",
      },
      { status: 400 }
    );
  }
  if (quotaStatus.exhausted) {
    return NextResponse.json(
      {
        ok: false,
        quotaExhausted: true,
        resetAt: quotaStatus.resetAt,
        error: quotaStatus.reason,
      },
      { status: 429 }
    );
  }

  const client = new GoogleGenAI({ apiKey: gem.apiKey });

  try {
    if (req.type === "project") {
      const contextLines = [
        `Nama Proyek: ${req.title}`,
        `Slug URL: ${req.slug || "-"}`,
        `Repositori: ${req.repoLabel || req.githubUrl || "-"}`,
        `Tech Stack: ${req.techStack || "Next.js, TypeScript, Tailwind CSS"}`,
        req.summary ? `Ringkasan Saat Ini: ${req.summary}` : null,
        req.notes ? `Catatan Tambahan: ${req.notes}` : null,
      ]
        .filter(Boolean)
        .join("\n");

      const targetInstruction =
        req.field === "summary"
          ? `Kembalikan HANYA JSON valid dengan format:
{
  "summary": "Ringkasan singkat yang menarik 1-2 kalimat dalam bahasa Indonesia (maksimal 220 karakter)"
}`
          : req.field === "description"
            ? `Kembalikan HANYA JSON valid dengan format:
{
  "description": "Uraian lengkap Tentang Proyek & Tujuan (2-3 paragraf jelas dalam bahasa Indonesia yang menjelaskan apa proyek ini, masalah yang diselesaikan, tujuan utamanya, serta manfaat bagi pengguna/developer)"
}`
            : `Kembalikan HANYA JSON valid dengan struktur persis berikut:
{
  "summary": "Ringkasan singkat 1-2 kalimat (maks 220 karakter)",
  "description": "Deskripsi lengkap Tentang Proyek & Tujuan 2-3 paragraf dalam Markdown",
  "features": ["Fitur 1", "Fitur 2", "Fitur 3", "Fitur 4"],
  "localSetupMd": "Langkah instalasi lokal dalam Markdown lengkap dengan blok kode bash"
}`;

      const prompt = `Buatkan teks dokumentasi proyek WebApp dalam bahasa Indonesia yang rapi, teknis namun ramah pemula untuk portofolio developer.
${contextLines}

${targetInstruction}`;

      const interaction = await client.interactions.create({
        model: gem.model,
        system_instruction:
          "Anda adalah technical writer senior berbahasa Indonesia. Selalu balas dalam JSON valid sesuai skema yang diminta tanpa teks tambahan di luar JSON.",
        input: prompt,
        store: false,
      });

      const obj = extractJsonBlock(interaction.output_text ?? "");
      if (!obj) {
        return NextResponse.json(
          { error: "Respons Gemini tidak dapat diparse menjadi format proyek." },
          { status: 502 }
        );
      }

      const { ipAddress, userAgent } = await getRequestMeta();
      await logAuditEvent({
        category: "audit_admin",
        level: "info",
        module: "projects",
        action: "ai_generate_project",
        details: `Gemini (${gem.model}) membuat ${req.field} proyek "${req.title}" untuk @${admin.username}.`,
        actorId: admin.id,
        ipAddress,
        userAgent,
      });

      return NextResponse.json({
        ok: true,
        model: gem.model,
        result: {
          summary:
            obj.summary !== undefined
              ? String(obj.summary).slice(0, 280)
              : undefined,
          description:
            obj.description !== undefined ? String(obj.description) : undefined,
          featuresText: Array.isArray(obj.features)
            ? obj.features.map((f) => String(f)).join("\n")
            : undefined,
          localSetupMd:
            obj.localSetupMd !== undefined
              ? String(obj.localSetupMd)
              : undefined,
        },
      });
    }

    if (req.type === "section_html") {
      const prompt = `Buatkan kode HTML responsif menggunakan class Tailwind CSS untuk satu section landing page modern dalam bahasa Indonesia.
Nama Section: ${req.sectionName || "Section Kustom"}
Instruksi Pengguna: ${req.instruction}

Aturan WAJIB:
- Hanya gunakan tag HTML aman berikut: section, div, span, h2, h3, h4, p, br, hr, ul, ol, li, strong, em, a, img, blockquote, code, pre.
- JANGAN gunakan <script>, <style>, <iframe>, <form>, <svg>, atau atribut onclick/on*.
- Gunakan token warna Tailwind yang serasi dengan mode terang & gelap: bg-surface-card, bg-surface-low, text-primary, text-secondary, text-on-surface, text-on-surface-variant, border-outline-variant, rounded-[16px], font-heading, font-code.
- Kembalikan HANYA potongan kode HTML murni tanpa penjelasan atau pembungkus markdown.`;

      const interaction = await client.interactions.create({
        model: gem.model,
        system_instruction:
          "Anda adalah frontend designer Tailwind CSS senior. Balas hanya dengan potongan HTML bersih yang aman dan siap dirender.",
        input: prompt,
        store: false,
      });

      const rawOutput = (interaction.output_text ?? "")
        .trim()
        .replace(/^```(?:html)?\s*/i, "")
        .replace(/```$/i, "")
        .trim();

      const sanitizedHtml = sanitizeSectionHtml(rawOutput);
      if (!sanitizedHtml.trim()) {
        return NextResponse.json(
          { error: "Gemini tidak menghasilkan HTML aman yang valid." },
          { status: 502 }
        );
      }

      const { ipAddress, userAgent } = await getRequestMeta();
      await logAuditEvent({
        category: "audit_admin",
        level: "info",
        module: "pages",
        action: "ai_generate_section_html",
        details: `Gemini (${gem.model}) membuat kode HTML section "${req.sectionName || "Kustom"}" untuk @${admin.username}.`,
        actorId: admin.id,
        ipAddress,
        userAgent,
      });

      return NextResponse.json({
        ok: true,
        model: gem.model,
        result: {
          html: sanitizedHtml,
        },
      });
    }

    // type === "article"
    const artContext = [
      `Judul Artikel: ${req.title}`,
      `Slug URL: ${req.slug || "-"}`,
      `Kategori: ${req.category || "Panduan Teknis"}`,
      `Tag: ${req.tags || "-"}`,
      req.excerpt ? `Ringkasan Saat Ini: ${req.excerpt}` : null,
      req.notes ? `Catatan Tambahan: ${req.notes}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    // Khusus generate isi artikel (content), kembalikan Markdown murni langsung
    // agar tidak pernah gagal JSON.parse akibat blok kode / kutipan panjang
    if (req.field === "content") {
      const prompt = `Tuliskan isi artikel blog teknologi lengkap dalam bahasa Indonesia menggunakan format Markdown yang rapi, praktis, dan ramah developer pemula hingga menengah.
${artContext}

Aturan WAJIB:
- Gunakan heading ## dan ###, daftar poin, dan contoh blok kode (mis. \`\`\`php, \`\`\`ts, dll.) bila relevan.
- Panjang artikel sekitar 400-700 kata.
- JANGAN membungkus seluruh jawaban dengan \`\`\`markdown atau JSON. Langsung tulis isi Markdown artikelnya saja.`;

      const interaction = await client.interactions.create({
        model: gem.model,
        system_instruction:
          "Anda adalah penulis blog teknologi senior berbahasa Indonesia. Balas langsung dengan konten Markdown bersih siap terbit tanpa pembungkus JSON atau kata pengantar.",
        input: prompt,
        store: false,
      });

      const contentRaw = (interaction.output_text ?? "")
        .trim()
        .replace(/^```(?:markdown|md)?\s*/i, "")
        .replace(/```$/i, "")
        .trim();

      if (!contentRaw) {
        return NextResponse.json(
          { error: "Gemini tidak mengembalikan isi artikel Markdown." },
          { status: 502 }
        );
      }

      await clearGeminiQuotaStatus();

      const { ipAddress, userAgent } = await getRequestMeta();
      await logAuditEvent({
        category: "audit_admin",
        level: "info",
        module: "articles",
        action: "ai_generate_article",
        details: `Gemini (${gem.model}) membuat content artikel "${req.title}" untuk @${admin.username}.`,
        actorId: admin.id,
        ipAddress,
        userAgent,
      });

      return NextResponse.json({
        ok: true,
        model: gem.model,
        result: {
          contentRaw,
        },
      });
    }

    const artInstruction =
      req.field === "excerpt"
        ? `Kembalikan HANYA JSON valid dengan format:
{
  "excerpt": "Ringkasan artikel yang menarik 1-2 kalimat dalam bahasa Indonesia (maksimal 240 karakter)"
}`
        : `Kembalikan HANYA JSON valid dengan format:
{
  "excerpt": "Ringkasan menarik 1-2 kalimat (maks 240 karakter)",
  "contentRaw": "Isi artikel lengkap dalam Markdown (gunakan heading ## dan ###, daftar poin, serta contoh kode bila relevan, minimal 400 kata)",
  "tags": ["tag1", "tag2", "tag3", "tag4"]
}`;

    const prompt = `Tuliskan konten blog teknologi dalam bahasa Indonesia yang informatif, terstruktur, praktis, dan ramah developer pemula hingga menengah.
${artContext}

${artInstruction}`;

    const interaction = await client.interactions.create({
      model: gem.model,
      system_instruction:
        "Anda adalah penulis blog teknologi senior berbahasa Indonesia. Selalu balas dalam JSON valid sesuai skema yang diminta tanpa teks tambahan di luar JSON.",
      input: prompt,
      store: false,
    });

    const obj = extractJsonBlock(interaction.output_text ?? "");
    if (!obj) {
      return NextResponse.json(
        { error: "Respons Gemini tidak dapat diparse menjadi format artikel." },
        { status: 502 }
      );
    }

    await clearGeminiQuotaStatus();

    const { ipAddress, userAgent } = await getRequestMeta();
    await logAuditEvent({
      category: "audit_admin",
      level: "info",
      module: "articles",
      action: "ai_generate_article",
      details: `Gemini (${gem.model}) membuat ${req.field} artikel "${req.title}" untuk @${admin.username}.`,
      actorId: admin.id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      model: gem.model,
      result: {
        excerpt:
          obj.excerpt !== undefined
            ? String(obj.excerpt).slice(0, 280)
            : undefined,
        contentRaw:
          obj.contentRaw !== undefined ? String(obj.contentRaw) : undefined,
        tagsText: Array.isArray(obj.tags)
          ? obj.tags.map((t) => String(t)).join(", ")
          : undefined,
      },
    });
  } catch (err) {
    if (isGeminiQuotaError(err)) {
      const status = await markGeminiQuotaExhausted();
      return NextResponse.json(
        {
          ok: false,
          quotaExhausted: true,
          resetAt: status.resetAt,
          error: status.reason,
        },
        { status: 429 }
      );
    }
    console.error("[ai_generate] Gemini error:", err);
    return NextResponse.json(
      {
        error:
          "Permintaan Gemini AI gagal diproses. Periksa API Key atau coba lagi beberapa saat.",
      },
      { status: 502 }
    );
  }
}
