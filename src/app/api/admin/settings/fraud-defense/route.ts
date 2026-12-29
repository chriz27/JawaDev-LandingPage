import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { logAuditEvent } from "@/lib/audit";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentAdmin, getRequestMeta } from "@/lib/auth/session";
import {
  encryptSecret,
  fraudDefenseUpdateSchema,
  getPublicFraudDefenseView,
  getStoredFraudDefense,
  normalizeIpList,
  saveStoredFraudDefense,
} from "@/lib/cms/fraud-defense";
import { getDb } from "@/lib/db";

export async function PATCH(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.SETTINGS_MANAGE)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  const parsed = fraudDefenseUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Pengaturan Fraud Defense tidak valid.",
      },
      { status: 400 }
    );
  }

  const current = await getStoredFraudDefense();
  const nextEnterpriseApiKeyEnc =
    parsed.data.enterpriseApiKey && parsed.data.enterpriseApiKey.trim()
      ? encryptSecret(parsed.data.enterpriseApiKey.trim())
      : current.enterpriseApiKeyEnc;
  const nextSecretEnc =
    parsed.data.recaptchaSecretKey && parsed.data.recaptchaSecretKey.trim()
      ? encryptSecret(parsed.data.recaptchaSecretKey.trim())
      : current.recaptchaSecretKeyEnc;

  await saveStoredFraudDefense({
    enabled: parsed.data.enabled,
    maxFailedAttempts: parsed.data.maxFailedAttempts,
    windowSeconds: parsed.data.windowSeconds,
    blockAutomatedClients: parsed.data.blockAutomatedClients,
    blockHighRiskThreshold: parsed.data.blockHighRiskThreshold,
    blockedIps: normalizeIpList(parsed.data.blockedIps),
    captchaProvider: parsed.data.captchaProvider,
    enterpriseProjectId: parsed.data.enterpriseProjectId,
    enterpriseSiteKey: parsed.data.enterpriseSiteKey,
    enterpriseApiKeyEnc: nextEnterpriseApiKeyEnc,
    enterpriseMinScore: parsed.data.enterpriseMinScore,
    recaptchaEnabled: parsed.data.captchaProvider === "v2_checkbox",
    recaptchaSiteKey: parsed.data.recaptchaSiteKey,
    recaptchaSecretKeyEnc: nextSecretEnc,
    updatedAt: new Date().toISOString(),
  });

  const { ipAddress, userAgent } = await getRequestMeta();
  await logAuditEvent({
    category: "audit_admin",
    level: "security",
    module: "settings",
    action: "fraud_defense_updated",
    details: `Pengaturan Fraud Defense diperbarui oleh @${admin.username} (aktif: ${parsed.data.enabled}, captcha: ${parsed.data.captchaProvider}, rate-limit: ${parsed.data.maxFailedAttempts}/${parsed.data.windowSeconds}d, blockBot: ${parsed.data.blockAutomatedClients}, riskThreshold: ${parsed.data.blockHighRiskThreshold}, blockedIps: ${normalizeIpList(parsed.data.blockedIps).length}).`,
    actorId: admin.id,
    ipAddress,
    userAgent,
  });

  revalidatePath("/admin/settings");
  const view = await getPublicFraudDefenseView();
  return NextResponse.json({ ok: true, fraudDefense: view });
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
  }
  if (!hasPermission(admin.permissions, PERMISSIONS.SETTINGS_MANAGE)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  let body: { action?: string };
  try {
    body = (await request.json()) as { action?: string };
  } catch {
    return NextResponse.json({ error: "Format JSON tidak valid." }, { status: 400 });
  }

  if (body.action === "clear_attempts") {
    const db = getDb();
    const deleted = await db.loginAttempt.deleteMany({
      where: { succeeded: false },
    });
    const { ipAddress, userAgent } = await getRequestMeta();
    await logAuditEvent({
      category: "audit_admin",
      level: "security",
      module: "settings",
      action: "fraud_rate_limit_cleared",
      details: `Riwayat percobaan login gagal (${deleted.count} baris) dibersihkan oleh @${admin.username}.`,
      actorId: admin.id,
      ipAddress,
      userAgent,
    });
    return NextResponse.json({
      ok: true,
      clearedCount: deleted.count,
      message: `${deleted.count} catatan percobaan gagal dibersihkan. Blokir rate-limit direset.`,
    });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
}
