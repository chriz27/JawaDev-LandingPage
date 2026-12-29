import { NextResponse } from "next/server";
import { generateManualCaptcha } from "@/lib/auth/captcha";
import { getResolvedFraudDefense } from "@/lib/cms/fraud-defense";

export const dynamic = "force-dynamic";

export async function GET() {
  const fraud = await getResolvedFraudDefense();

  if (fraud.captchaMode === "enterprise" && fraud.enterpriseSiteKey) {
    return NextResponse.json(
      {
        ok: true,
        mode: "enterprise",
        siteKey: fraud.enterpriseSiteKey,
        action: "LOGIN",
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  if (fraud.captchaMode === "v2_checkbox" && fraud.recaptchaSiteKey) {
    return NextResponse.json(
      {
        ok: true,
        mode: "google",
        siteKey: fraud.recaptchaSiteKey,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  const challenge = generateManualCaptcha();
  return NextResponse.json(
    {
      ok: true,
      mode: "manual",
      question: challenge.question,
      challengeToken: challenge.challengeToken,
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}
