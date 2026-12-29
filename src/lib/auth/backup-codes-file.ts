export const ENCRYPTED_BACKUP_SCHEMA = "jawadev-2fa-backup-v1" as const;

export interface EncryptedBackupFileEnvelope {
  schema: typeof ENCRYPTED_BACKUP_SCHEMA;
  algorithm: "aes-256-gcm";
  account: string;
  issuer: string;
  createdAt: string;
  encryptedPayload: string;
}

export function slugifyFilenamePart(raw: string, fallback: string): string {
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallback;
}

/**
 * Format nama file sesuai standar: [username]-backup-code-[nama-instansi].json
 */
export function buildBackupFileName(
  username: string,
  institutionName: string
): string {
  const userPart = slugifyFilenamePart(username, "admin");
  const instPart = slugifyFilenamePart(institutionName, "jawadev");
  return `${userPart}-backup-code-${instPart}.json`;
}

export function buildBackupCodesFileContent(params: {
  username: string;
  email: string;
  codes: string[];
}): string {
  const createdAt = new Date().toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const lines = [
    "============================================================",
    "JawaDev CMS — Kode Cadangan 2FA (Backup Codes)",
    "============================================================",
    `Akun    : @${params.username} (${params.email})`,
    `Dibuat  : ${createdAt}`,
    "Catatan : Setiap kode hanya berlaku 1x pakai. Simpan di tempat aman.",
    "------------------------------------------------------------",
    ...params.codes.map((code, idx) => `${idx + 1}. ${code}`),
    "============================================================",
    "",
  ];
  return lines.join("\n");
}

/**
 * Mengekstrak daftar kode cadangan 2FA berformat XXXX-XXXX dari teks polos (.txt).
 */
export function extractBackupCodesFromText(rawText: string): string[] {
  if (!rawText) return [];
  const matches = rawText.toUpperCase().match(/\b[A-F0-9]{4}-[A-F0-9]{4}\b/g);
  if (!matches) return [];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const code of matches) {
    if (!seen.has(code)) {
      seen.add(code);
      unique.push(code);
    }
    if (unique.length >= 12) break;
  }
  return unique;
}

export type ParsedUploadedBackupFile =
  | { kind: "encrypted"; encryptedPayload: string; account?: string }
  | { kind: "plain"; codes: string[] }
  | { kind: "invalid" };

/**
 * Mem-parse file backup 2FA yang diunggah di /meadmin:
 * - Prioritas 1: File .json terenkripsi AES-256-GCM (schema jawadev-2fa-backup-v1)
 * - Fallback: File teks/JSON polos berisi kode XXXX-XXXX
 */
export function parseUploadedBackupFile(
  rawText: string
): ParsedUploadedBackupFile {
  const trimmed = rawText.trim();
  if (!trimmed) return { kind: "invalid" };

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<EncryptedBackupFileEnvelope>;
      if (
        parsed &&
        parsed.schema === ENCRYPTED_BACKUP_SCHEMA &&
        typeof parsed.encryptedPayload === "string" &&
        parsed.encryptedPayload.split(".").length === 3
      ) {
        return {
          kind: "encrypted",
          encryptedPayload: parsed.encryptedPayload,
          account:
            typeof parsed.account === "string" ? parsed.account : undefined,
        };
      }
    } catch {
      // Lanjut fallback ekstraksi teks
    }
  }

  const codes = extractBackupCodesFromText(trimmed);
  if (codes.length > 0) {
    return { kind: "plain", codes };
  }

  return { kind: "invalid" };
}
