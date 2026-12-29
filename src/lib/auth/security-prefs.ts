import crypto from "node:crypto";
import { getDb } from "@/lib/db";
import { appEnv } from "@/lib/env";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export interface AdminSecurityPrefs {
  singleSessionOnly: boolean;
  twoFactorEnabled: boolean;
  twoFactorSecretEnc: string | null;
  twoFactorBackupHashes: string[];
  ssoGoogleEnabled: boolean;
  ssoGoogleEmail: string | null;
  ssoGithubEnabled: boolean;
  ssoGithubUsername: string | null;
  updatedAt: string;
}

const DEFAULT_PREFS: AdminSecurityPrefs = {
  singleSessionOnly: false,
  twoFactorEnabled: false,
  twoFactorSecretEnc: null,
  twoFactorBackupHashes: [],
  ssoGoogleEnabled: false,
  ssoGoogleEmail: null,
  ssoGithubEnabled: false,
  ssoGithubUsername: null,
  updatedAt: "",
};

function deriveAesKey(): Buffer {
  const secret = appEnv.AUTH_SECRET?.trim() || "";
  if (process.env.NODE_ENV === "production") {
    if (!secret) {
      throw new Error(
        "AUTH_SECRET belum dikonfigurasi di Environment Variables production."
      );
    }
    if (secret.length < 32) {
      console.warn(
        "[security] AUTH_SECRET di production kurang dari 32 karakter; disarankan menggunakan minimal 32 karakter acak."
      );
    }
  }
  return crypto
    .createHash("sha256")
    .update(secret || "jawadev-dev-auth-secret-fallback")
    .digest();
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", deriveAesKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plain, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}.${tag.toString("hex")}.${encrypted.toString("hex")}`;
}

export function decryptSecret(encoded: string): string | null {
  try {
    const parts = encoded.split(".");
    if (parts.length !== 3) return null;
    const iv = Buffer.from(parts[0], "hex");
    const tag = Buffer.from(parts[1], "hex");
    const data = Buffer.from(parts[2], "hex");
    const decipher = crypto.createDecipheriv("aes-256-gcm", deriveAesKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString(
      "utf8"
    );
  } catch {
    return null;
  }
}

export function generateBase32Secret(byteLength = 20): string {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = "";

  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32ToBuffer(base32: string): Buffer {
  const cleaned = base32.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];

  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/**
 * RFC 6238 TOTP (HMAC-SHA1, 6 digit, step 30 detik).
 */
export function generateTotpCode(
  base32Secret: string,
  timestampMs = Date.now(),
  stepSeconds = 30
): string {
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const key = base32ToBuffer(base32Secret);
  const hmac = crypto.createHmac("sha1", key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(code % 1_000_000).padStart(6, "0");
}

export function verifyTotpCode(
  base32Secret: string,
  inputCode: string,
  timestampMs = Date.now(),
  window = 1
): boolean {
  const normalized = inputCode.replace(/\s|-/g, "");
  if (!/^\d{6}$/.test(normalized)) return false;

  for (let delta = -window; delta <= window; delta++) {
    const expected = generateTotpCode(
      base32Secret,
      timestampMs + delta * 30_000
    );
    if (
      crypto.timingSafeEqual(
        Buffer.from(normalized, "utf8"),
        Buffer.from(expected, "utf8")
      )
    ) {
      return true;
    }
  }
  return false;
}

export function buildOtpAuthUri(params: {
  issuer: string;
  accountName: string;
  secret: string;
}): string {
  const cleanIssuer = params.issuer.replace(/:/g, " ").trim() || "JawaDev";
  const cleanAccount = params.accountName.trim();
  const issuerEnc = encodeURIComponent(cleanIssuer);
  const accountEnc = encodeURIComponent(cleanAccount);
  return `otpauth://totp/${issuerEnc}:${accountEnc}?secret=${params.secret}&issuer=${issuerEnc}&algorithm=SHA1&digits=6&period=30`;
}

export function generateBackupCodes(count = 6): {
  plainCodes: string[];
  hashes: string[];
} {
  const plainCodes: string[] = [];
  const hashes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(4).toString("hex").toUpperCase();
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
    plainCodes.push(formatted);
    hashes.push(hashBackupCode(formatted));
  }
  return { plainCodes, hashes };
}

export function hashBackupCode(code: string): string {
  const normalized = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

function prefKey(userId: string): string {
  return `admin_security:${userId}`;
}

export async function getAdminSecurityPrefs(
  userId: string
): Promise<AdminSecurityPrefs> {
  if (!appEnv.DATABASE_URL) return { ...DEFAULT_PREFS };
  try {
    const db = getDb();
    const row = await db.systemSetting.findUnique({
      where: { key: prefKey(userId) },
    });
    if (!row?.value) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(row.value) as Partial<AdminSecurityPrefs>;
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      twoFactorBackupHashes: Array.isArray(parsed.twoFactorBackupHashes)
        ? parsed.twoFactorBackupHashes
        : [],
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export async function saveAdminSecurityPrefs(
  userId: string,
  prefs: AdminSecurityPrefs
): Promise<void> {
  const db = getDb();
  const payload: AdminSecurityPrefs = {
    ...prefs,
    updatedAt: new Date().toISOString(),
  };
  await db.systemSetting.upsert({
    where: { key: prefKey(userId) },
    update: { value: JSON.stringify(payload) },
    create: { key: prefKey(userId), value: JSON.stringify(payload) },
  });
}
