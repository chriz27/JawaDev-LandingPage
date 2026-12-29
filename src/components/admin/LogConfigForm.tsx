"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Card } from "@/components/ui/Card";

interface LogConfigFormProps {
  initialEnabled: boolean;
  initialRetentionDays: number;
}

export function LogConfigForm({
  initialEnabled,
  initialRetentionDays,
}: LogConfigFormProps) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [retentionDays, setRetentionDays] = useState(initialRetentionDays);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/logs/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, retentionDays }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      setMessage(
        res.ok && data.ok
          ? "Konfigurasi retensi log tersimpan."
          : (data.error ?? "Gagal menyimpan konfigurasi.")
      );
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <form
        onSubmit={handleSave}
        className="flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="h-4 w-4 accent-secondary"
            />
            <span>Pencatatan Log Aktif</span>
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold">
            <span>Retensi (hari):</span>
            <input
              type="number"
              min={7}
              max={3650}
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="w-24 rounded-[8px] border border-outline-variant bg-surface-low px-2.5 py-1 font-code text-xs"
            />
          </label>
          {message ? (
            <span className="text-xs font-medium text-secondary">{message}</span>
          ) : null}
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-[10px] border border-outline-variant bg-surface-card px-3.5 py-1.5 text-xs font-semibold hover:border-secondary disabled:opacity-50"
        >
          {saving ? "Menyimpan..." : "Simpan Konfigurasi"}
        </button>
      </form>
    </Card>
  );
}
