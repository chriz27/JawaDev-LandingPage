import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentAdmin } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { sanitizeSectionHtml } from "@/lib/cms/sections";

const schema = z.object({
  html: z.string().max(30000),
});

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.PAGES_CUSTOM_HTML)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Konten HTML tidak valid." }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    sanitizedHtml: sanitizeSectionHtml(parsed.data.html),
  });
}
