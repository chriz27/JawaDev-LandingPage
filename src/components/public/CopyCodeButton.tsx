"use client";

import { useState } from "react";

interface CopyCodeButtonProps {
  code: string;
  label?: string;
}

export function CopyCodeButton({
  code,
  label = "Salin Perintah",
}: CopyCodeButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan jika clipboard diblokir
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary"
    >
      {copied ? "✓ Disalin!" : label}
    </button>
  );
}
