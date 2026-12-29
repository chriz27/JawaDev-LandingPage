import crypto from "crypto";

const CAPTCHA_TTL_MS = 5 * 60 * 1000; // 5 menit

function getCaptchaSecret(): string {
  return process.env.AUTH_SECRET || "jawadev-dev-captcha-secret-change-me";
}

export function isGoogleRecaptchaActive(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim() &&
      process.env.RECAPTCHA_SECRET_KEY?.trim()
  );
}

function signAnswer(answer: string, expiresAt: number, nonce: string): string {
  return crypto
    .createHmac("sha256", getCaptchaSecret())
    .update(`${answer.trim()}|${expiresAt}|${nonce}`)
    .digest("hex");
}

export interface ManualCaptchaChallenge {
  question: string;
  challengeToken: string;
  expiresAt: number;
}

/**
 * Menghasilkan tantangan matematika sederhana yang ditandatangani HMAC-SHA256
 * (stateless, aman untuk Vercel Serverless, jawaban tidak pernah dikirim ke client).
 */
export function generateManualCaptcha(now = Date.now()): ManualCaptchaChallenge {
  const a = crypto.randomInt(2, 15);
  const b = crypto.randomInt(1, 10);
  const isAdd = crypto.randomInt(0, 2) === 0;

  const [left, right] = isAdd ? [a, b] : [Math.max(a, b), Math.min(a, b)];
  const answer = String(isAdd ? left + right : left - right);
  const question = isAdd ? `${left} + ${right} = ?` : `${left} - ${right} = ?`;

  const expiresAt = now + CAPTCHA_TTL_MS;
  const nonce = crypto.randomBytes(12).toString("hex");
  const sig = signAnswer(answer, expiresAt, nonce);

  const challengeToken = Buffer.from(
    JSON.stringify({ expiresAt, nonce, sig }),
    "utf-8"
  ).toString("base64url");

  return { question, challengeToken, expiresAt };
}

export function verifyManualCaptcha(
  challengeToken: string | undefined,
  userAnswer: string | undefined,
  now = Date.now()
): boolean {
  if (!challengeToken || !userAnswer || !userAnswer.trim()) {
    return false;
  }

  let parsed: { expiresAt?: unknown; nonce?: unknown; sig?: unknown };
  try {
    const raw = Buffer.from(challengeToken, "base64url").toString("utf-8");
    parsed = JSON.parse(raw) as {
      expiresAt?: unknown;
      nonce?: unknown;
      sig?: unknown;
    };
  } catch {
    return false;
  }

  if (
    typeof parsed.expiresAt !== "number" ||
    typeof parsed.nonce !== "string" ||
    typeof parsed.sig !== "string"
  ) {
    return false;
  }

  if (now > parsed.expiresAt) {
    return false;
  }

  const expectedSig = signAnswer(userAnswer, parsed.expiresAt, parsed.nonce);
  const a = Buffer.from(parsed.sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length) {
    return false;
  }

  return crypto.timingSafeEqual(a, b);
}

export async function verifyGoogleRecaptcha(
  token: string,
  secretOverride?: string
): Promise<boolean> {
  const secret = (secretOverride ?? process.env.RECAPTCHA_SECRET_KEY)?.trim();
  if (!secret || !token) return false;

  try {
    const params = new URLSearchParams({ secret, response: token });
    const res = await fetch(
      "https://www.google.com/recaptcha/api/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      }
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

export interface EnterpriseAssessmentResult {
  ok: boolean;
  score?: number;
  reasons?: string[];
  invalidReason?: string;
  error?: string;
}

/**
 * Verifikasi token Google Cloud Fraud Defense (reCAPTCHA Enterprise Assessments REST API).
 * Endpoint: POST https://recaptchaenterprise.googleapis.com/v1/projects/{projectId}/assessments?key={apiKey}
 */
export async function verifyRecaptchaEnterprise(params: {
  projectId: string;
  apiKey: string;
  siteKey: string;
  token: string;
  expectedAction?: string;
  minScore?: number;
}): Promise<EnterpriseAssessmentResult> {
  const {
    projectId,
    apiKey,
    siteKey,
    token,
    expectedAction = "LOGIN",
    minScore = 0.5,
  } = params;

  if (!projectId || !apiKey || !siteKey || !token) {
    return {
      ok: false,
      error: "Parameter Google Cloud Fraud Defense tidak lengkap.",
    };
  }

  try {
    const endpoint = `https://recaptchaenterprise.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/assessments?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: {
          token,
          expectedAction,
          siteKey,
        },
      }),
    });

    const data = (await res.json()) as {
      error?: { message?: string };
      tokenProperties?: {
        valid?: boolean;
        action?: string;
        invalidReason?: string;
      };
      riskAnalysis?: {
        score?: number;
        reasons?: string[];
      };
    };

    if (!res.ok) {
      return {
        ok: false,
        error:
          data.error?.message ||
          `Google Cloud Fraud Defense mengembalikan HTTP ${res.status}.`,
      };
    }

    if (!data.tokenProperties?.valid) {
      return {
        ok: false,
        invalidReason: data.tokenProperties?.invalidReason ?? "INVALID",
        error: `Token Fraud Defense tidak valid (${data.tokenProperties?.invalidReason ?? "INVALID"}).`,
      };
    }

    if (
      expectedAction &&
      data.tokenProperties.action &&
      data.tokenProperties.action !== expectedAction
    ) {
      return {
        ok: false,
        invalidReason: "ACTION_MISMATCH",
        error: `Aksi Fraud Defense tidak cocok (${data.tokenProperties.action}).`,
      };
    }

    const score =
      typeof data.riskAnalysis?.score === "number"
        ? data.riskAnalysis.score
        : 0;
    const reasons = Array.isArray(data.riskAnalysis?.reasons)
      ? data.riskAnalysis.reasons
      : [];

    if (score < minScore) {
      return {
        ok: false,
        score,
        reasons,
        error: `Skor Google Fraud Defense terlalu rendah (${score.toFixed(2)} < ${minScore.toFixed(2)}).`,
      };
    }

    return { ok: true, score, reasons };
  } catch {
    return {
      ok: false,
      error: "Gagal menghubungi Google Cloud Fraud Defense API.",
    };
  }
}
