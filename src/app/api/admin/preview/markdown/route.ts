import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentAdmin } from "@/lib/auth/session";
import { renderSafeMarkdown } from "@/lib/content/markdown";

const previewSchema = z.object({
  markdown: z.string().max(100000),
});

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format tidak valid." }, { status: 400 });
  }

  const parsed = previewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Konten Markdown terlalu panjang atau tidak valid." },
      { status: 400 }
    );
  }

  const result = renderSafeMarkdown(parsed.data.markdown);
  return NextResponse.json({ ok: true, html: result.html, toc: result.toc });
}
