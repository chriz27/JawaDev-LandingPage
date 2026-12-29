"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Card } from "@/components/ui/Card";
import { ButtonLoadingContent } from "@/components/ui/SpinnerIcon";
import type {
  CaptchaProviderMode,
  PublicFraudDefenseView,
} from "@/lib/cms/fraud-defense";

interface FraudDefenseSettingsCardProps {
  initialData: PublicFraudDefenseView;
}

export function FraudDefenseSettingsCard({
  initialData,
}: FraudDefenseSettingsCardProps) {
  const router = useRouter();
  const [view, setView] = useState<PublicFraudDefenseView>(initialData);

  const [enabled, setEnabled] = useState(initialData.enabled);
  const [maxFailedAttempts, setMaxFailedAttempts] = useState(
    initialData.maxFailedAttempts
  );
  const [windowSeconds, setWindowSeconds] = useState(initialData.windowSeconds);
  const [blockAutomatedClients, setBlockAutomatedClients] = useState(
    initialData.blockAutomatedClients
  );
  const [blockHighRiskThreshold, setBlockHighRiskThreshold] = useState(
    initialData.blockHighRiskThreshold
  );
  const [blockedIpsText, setBlockedIpsText] = useState(
    initialData.blockedIps.join("\n")
  );

  // Mode Verifikasi Bot / Captcha
  const [captchaProvider, setCaptchaProvider] = useState<CaptchaProviderMode>(
    initialData.captchaProvider
  );

  // Google Cloud Fraud Defense (reCAPTCHA Enterprise)
  const [enterpriseProjectId, setEnterpriseProjectId] = useState(
    initialData.enterpriseProjectId
  );
  const [enterpriseSiteKey, setEnterpriseSiteKey] = useState(
    initialData.enterpriseSiteKey
  );
  const [enterpriseApiKey, setEnterpriseApiKey] = useState("");
  const [enterpriseMinScore, setEnterpriseMinScore] = useState(
    initialData.enterpriseMinScore
  );

  // Classic reCAPTCHA v2 Checkbox
  const [recaptchaSiteKey, setRecaptchaSiteKey] = useState(
    initialData.recaptchaSiteKey
  );
  const [recaptchaSecretKey, setRecaptchaSecretKey] = useState("");

  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const blockedIps = blockedIpsText
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/admin/settings/fraud-defense", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          maxFailedAttempts,
          windowSeconds,
          blockAutomatedClients,
          blockHighRiskThreshold,
          blockedIps,
          captchaProvider,
          enterpriseProjectId,
          enterpriseSiteKey,
          enterpriseApiKey: enterpriseApiKey || undefined,
          enterpriseMinScore,
          recaptchaEnabled: captchaProvider === "v2_checkbox",
          recaptchaSiteKey,
          recaptchaSecretKey: recaptchaSecretKey || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        fraudDefense?: PublicFraudDefenseView;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal menyimpan pengaturan Fraud Defense.",
        });
      } else {
        if (data.fraudDefense) {
          setView(data.fraudDefense);
          setBlockedIpsText(data.fraudDefense.blockedIps.join("\n"));
        }
        setEnterpriseApiKey("");
        setRecaptchaSecretKey("");
        setFeedback({
          type: "success",
          text: "Pengaturan Fraud Defense berhasil disimpan dan langsung aktif pada halaman login /meadmin.",
        });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleClearRateLimit() {
    setClearing(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/settings/fraud-defense", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear_attempts" }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal mereset blokir rate-limit.",
        });
      } else {
        setFeedback({
          type: "success",
          text: data.message ?? "Blokir rate-limit berhasil direset.",
        });
      }
    } finally {
      setClearing(false);
    }
  }

  const activeCaptchaLabel =
    view.captchaMode === "enterprise"
      ? "Google Cloud Fraud Defense (Enterprise)"
      : view.captchaMode === "v2_checkbox"
        ? "Google reCAPTCHA v2 Checkbox"
        : "Manual Captcha (HMAC)";

  return (
    <div className="mx-auto max-w-6xl">
      <Card className="p-5 sm:p-6">
        <form onSubmit={handleSave} className="space-y-5">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-heading text-lg font-bold text-primary">
                  Fraud Defense &amp; Proteksi Login
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-code text-[11px] font-semibold ${
                    enabled
                      ? "bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
                      : "bg-[var(--status-plan-bg)] text-[var(--status-plan)] dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      enabled ? "bg-emerald-500" : "bg-slate-400"
                    }`}
                  />
                  {enabled ? "Proteksi Aktif" : "Nonaktif"}
                </span>
              </div>
              <p className="mt-1 text-xs text-on-surface-variant">
                Integrasi <strong>Google Cloud Fraud Defense (reCAPTCHA Enterprise)</strong>,
                rate limiter anti brute-force, deteksi bot/anomali risiko, dan
                IP blacklist untuk halaman login{" "}
                <code className="font-code">/meadmin</code>.
              </p>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-xs font-semibold text-on-surface">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 accent-secondary"
              />
              <span>Aktifkan Fraud Defense</span>
            </label>
          </div>

          {/* Ringkasan Status Cepat */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-[12px] border border-outline-variant/70 bg-surface-low px-3.5 py-2.5">
              <p className="text-[11px] text-on-surface-variant">
                Rate Limiter Login
              </p>
              <p className="mt-0.5 font-code text-xs font-bold text-primary">
                Maks. {maxFailedAttempts} gagal / {windowSeconds} detik
              </p>
            </div>
            <div className="rounded-[12px] border border-outline-variant/70 bg-surface-low px-3.5 py-2.5">
              <p className="text-[11px] text-on-surface-variant">
                Verifikasi Bot Aktif
              </p>
              <p className="mt-0.5 font-code text-xs font-bold text-primary">
                {activeCaptchaLabel}
              </p>
            </div>
            <div className="rounded-[12px] border border-outline-variant/70 bg-surface-low px-3.5 py-2.5">
              <p className="text-[11px] text-on-surface-variant">
                IP Blacklist &amp; Ambang Risiko
              </p>
              <p className="mt-0.5 font-code text-xs font-bold text-primary">
                {view.blockedIps.length} IP ·{" "}
                {blockHighRiskThreshold > 0
                  ? `Blokir ≥ ${blockHighRiskThreshold}`
                  : "Mode Pantau (Log)"}
              </p>
            </div>
          </div>

          {/* Baris Pengaturan */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Kolom Kiri: Rate Limit & Deteksi Anomali */}
            <div className="space-y-3.5 rounded-[14px] border border-outline-variant/80 bg-surface-low/60 p-4">
              <p className="text-xs font-bold text-primary">
                1. Rate Limiter &amp; Deteksi Anomali
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface">
                    Maks. Percobaan Gagal (1–20)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={maxFailedAttempts}
                    onChange={(e) =>
                      setMaxFailedAttempts(Number(e.target.value) || 5)
                    }
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface">
                    Durasi Blokir (15–3600 detik)
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={3600}
                    value={windowSeconds}
                    onChange={(e) =>
                      setWindowSeconds(Number(e.target.value) || 60)
                    }
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-on-surface">
                  Ambang Blokir Risk Score Internal
                </label>
                <select
                  value={blockHighRiskThreshold}
                  onChange={(e) =>
                    setBlockHighRiskThreshold(Number(e.target.value))
                  }
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs text-on-surface focus:border-secondary focus:outline-none"
                >
                  <option value={0}>0 — Hanya catat di Audit Log (Pantau)</option>
                  <option value={50}>50 — Ketat (Blokir Risiko Sedang–Tinggi)</option>
                  <option value={70}>70 — Seimbang (Blokir Risiko Tinggi)</option>
                  <option value={85}>85 — Longgar (Blokir Risiko Sangat Tinggi)</option>
                </select>
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2.5 text-xs text-on-surface">
                <input
                  type="checkbox"
                  checked={blockAutomatedClients}
                  onChange={(e) => setBlockAutomatedClients(e.target.checked)}
                  className="h-4 w-4 accent-secondary"
                />
                <span>
                  Blokir otomatis klien Bot / CLI (cURL, Postman, headless
                  script)
                </span>
              </label>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-on-surface">
                  IP Blacklist (1 alamat IP per baris)
                </label>
                <textarea
                  rows={3}
                  value={blockedIpsText}
                  onChange={(e) => setBlockedIpsText(e.target.value)}
                  placeholder={"203.0.113.10\n198.51.100.25"}
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                />
              </div>
            </div>

            {/* Kolom Kanan: Mode Verifikasi Bot (Google Cloud Fraud Defense Enterprise / v2 / Manual) */}
            <div className="flex flex-col justify-between space-y-3.5 rounded-[14px] border border-outline-variant/80 bg-surface-low/60 p-4">
              <div className="space-y-3.5">
                <p className="text-xs font-bold text-primary">
                  2. Provider Verifikasi Bot &amp; Google Cloud Fraud Defense
                </p>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface">
                    Mode Verifikasi di /meadmin
                  </label>
                  <select
                    value={captchaProvider}
                    onChange={(e) =>
                      setCaptchaProvider(e.target.value as CaptchaProviderMode)
                    }
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface focus:border-secondary focus:outline-none"
                  >
                    <option value="enterprise">
                      Google Cloud Fraud Defense (reCAPTCHA Enterprise — Score-based)
                    </option>
                    <option value="v2_checkbox">
                      Google reCAPTCHA v2 Checkbox (Klasik)
                    </option>
                    <option value="manual">
                      Manual Captcha (Matematika HMAC — Tanpa Google)
                    </option>
                  </select>
                </div>

                {captchaProvider === "enterprise" ? (
                  <div className="space-y-3 rounded-[12px] border border-secondary/30 bg-surface-card/70 p-3">
                    <p className="text-[11px] leading-relaxed text-on-surface-variant">
                      Memuat{" "}
                      <code className="font-code">recaptcha/enterprise.js</code>{" "}
                      secara otomatis tanpa kotak centang, lalu memverifikasi
                      skor ke Google Cloud{" "}
                      <code className="font-code">assessments</code> REST API
                      (action <code className="font-code">LOGIN</code>).
                    </p>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold text-on-surface">
                          Google Cloud Project ID
                        </label>
                        <input
                          type="text"
                          value={enterpriseProjectId}
                          onChange={(e) =>
                            setEnterpriseProjectId(e.target.value)
                          }
                          placeholder="gen-lang-client-0662903085"
                          className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-semibold text-on-surface">
                          Skor Minimum Lolos (0.1–0.9)
                        </label>
                        <select
                          value={enterpriseMinScore}
                          onChange={(e) =>
                            setEnterpriseMinScore(Number(e.target.value))
                          }
                          className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                        >
                          <option value={0.3}>0.3 — Longgar</option>
                          <option value={0.5}>0.5 — Rekomendasi Google</option>
                          <option value={0.7}>0.7 — Ketat</option>
                          <option value={0.8}>0.8 — Sangat Ketat</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-on-surface">
                        Fraud Defense Site Key (Key ID)
                      </label>
                      <input
                        type="text"
                        value={enterpriseSiteKey}
                        onChange={(e) => setEnterpriseSiteKey(e.target.value)}
                        placeholder="6LfyVIuA..."
                        className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-on-surface">
                        Google Cloud API Key{" "}
                        {view.hasEnterpriseApiKey ? (
                          <span className="font-code text-[10px] text-[var(--status-release)]">
                            (tersimpan · kosongkan jika tidak diubah)
                          </span>
                        ) : null}
                      </label>
                      <input
                        type="password"
                        value={enterpriseApiKey}
                        onChange={(e) => setEnterpriseApiKey(e.target.value)}
                        placeholder={
                          view.hasEnterpriseApiKey
                            ? "••••••••••••••••••••"
                            : "AIzaSy..."
                        }
                        className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                      />
                    </div>
                  </div>
                ) : captchaProvider === "v2_checkbox" ? (
                  <div className="space-y-3 rounded-[12px] border border-outline-variant/80 bg-surface-card/70 p-3">
                    <p className="text-[11px] leading-relaxed text-on-surface-variant">
                      Hanya untuk kunci bertipe{" "}
                      <strong>reCAPTCHA v2 Checkbox (&quot;Saya bukan robot&quot;)</strong>.
                    </p>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-on-surface">
                        reCAPTCHA v2 Site Key
                      </label>
                      <input
                        type="text"
                        value={recaptchaSiteKey}
                        onChange={(e) => setRecaptchaSiteKey(e.target.value)}
                        placeholder="6Lc..."
                        className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-on-surface">
                        reCAPTCHA v2 Secret Key{" "}
                        {view.hasRecaptchaSecret ? (
                          <span className="font-code text-[10px] text-[var(--status-release)]">
                            (tersimpan · kosongkan jika tidak diubah)
                          </span>
                        ) : null}
                      </label>
                      <input
                        type="password"
                        value={recaptchaSecretKey}
                        onChange={(e) => setRecaptchaSecretKey(e.target.value)}
                        placeholder={
                          view.hasRecaptchaSecret
                            ? "••••••••••••••••••••"
                            : "6Lc..."
                        }
                        className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[12px] border border-outline-variant/80 bg-surface-card/70 p-3 text-[11px] leading-relaxed text-on-surface-variant">
                    Mode <strong>Manual Captcha</strong> menggunakan tantangan
                    matematika bertanda tangan <strong>HMAC-SHA256</strong>{" "}
                    tanpa ketergantungan layanan eksternal.
                  </div>
                )}
              </div>

              <div className="rounded-[10px] border border-outline-variant/60 bg-surface-card/70 px-3 py-2 text-[11px] text-on-surface-variant">
                Tip uji coba: klik <strong>Reset Blokir Rate-Limit</strong> di
                bawah jika Anda sedang mengetes simulasi salah password agar
                bisa langsung mencoba login kembali.
              </div>
            </div>
          </div>

          {feedback ? (
            <p
              role="status"
              className={`rounded-[10px] px-3 py-2 text-xs font-medium ${
                feedback.type === "error"
                  ? "bg-error-container text-on-error-container"
                  : "bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
              }`}
            >
              {feedback.text}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/60 pt-3">
            <button
              type="button"
              disabled={clearing}
              aria-busy={clearing || undefined}
              onClick={() => void handleClearRateLimit()}
              className="inline-flex items-center justify-center rounded-[10px] border border-outline-variant bg-surface-card px-3.5 py-2 text-xs font-semibold text-on-surface-variant hover:border-secondary hover:text-secondary disabled:opacity-60"
            >
              {clearing ? (
                <ButtonLoadingContent label="Memproses..." />
              ) : (
                "Reset Blokir Rate-Limit"
              )}
            </button>
            <button
              type="submit"
              disabled={saving}
              aria-busy={saving || undefined}
              className="inline-flex items-center justify-center rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:opacity-90 disabled:opacity-60"
            >
              {saving ? (
                <ButtonLoadingContent label="Memproses..." />
              ) : (
                "Simpan Fraud Defense"
              )}
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}
