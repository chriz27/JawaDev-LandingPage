"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { Card } from "@/components/ui/Card";
import { parseGoogleOAuthCredentialsJson } from "@/lib/cms/google-oauth-json";
import type {
  GeminiModelId,
  PublicIntegrationsView,
} from "@/lib/cms/integrations";

interface IntegrationsSettingsCardProps {
  initialData: PublicIntegrationsView;
  siteUrl: string;
}

interface TestState {
  status: "idle" | "testing" | "ok" | "error";
  message: string;
}

const MODEL_OPTIONS: Array<{ value: GeminiModelId; label: string }> = [
  { value: "gemini-helium", label: "Gemini Helium (Default — Cepat & Efisien)" },
  { value: "gemini-4-neon", label: "Gemini 4 Neon (Kualitas Tinggi)" },
  {
    value: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite (Ringan & Hemat)",
  },
];

function StatusPill({
  configured,
  enabled,
  testStatus,
}: {
  configured: boolean;
  enabled: boolean;
  testStatus: TestState["status"];
}) {
  if (testStatus === "testing") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-container px-2.5 py-0.5 font-code text-[11px] font-semibold text-secondary">
        <span className="h-1.5 w-1.5 animate-ping rounded-full bg-secondary" />
        Menguji...
      </span>
    );
  }
  if (testStatus === "ok") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--status-release-bg)] px-2.5 py-0.5 font-code text-[11px] font-semibold text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        API Terhubung
      </span>
    );
  }
  if (testStatus === "error") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-error-container px-2.5 py-0.5 font-code text-[11px] font-semibold text-on-error-container">
        <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
        Gagal Terhubung
      </span>
    );
  }
  if (configured && enabled) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--status-release-bg)] px-2.5 py-0.5 font-code text-[11px] font-semibold text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--status-release)]" />
        Siap (Aktif)
      </span>
    );
  }
  if (configured) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--status-progress-bg)] px-2.5 py-0.5 font-code text-[11px] font-semibold text-[var(--status-progress)] dark:bg-amber-950/60 dark:text-amber-300">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Terkonfigurasi (Nonaktif)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--status-plan-bg)] px-2.5 py-0.5 font-code text-[11px] font-semibold text-[var(--status-plan)] dark:bg-slate-800 dark:text-slate-300">
      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
      Belum Diatur
    </span>
  );
}

export function IntegrationsSettingsCard({
  initialData,
  siteUrl,
}: IntegrationsSettingsCardProps) {
  const router = useRouter();
  const baseUrl = (siteUrl || "https://jawadev.vercel.app").replace(/\/+$/, "");

  const [view, setView] = useState<PublicIntegrationsView>(initialData);

  // Google OAuth Form
  const [gEnabled, setGEnabled] = useState(initialData.googleOauth.enabled);
  const [gClientId, setGClientId] = useState(initialData.googleOauth.clientId);
  const [gClientSecret, setGClientSecret] = useState("");
  const [gDomain, setGDomain] = useState(initialData.googleOauth.allowedDomain);
  const [gJsonFileName, setGJsonFileName] = useState("");
  const [gSaving, setGSaving] = useState(false);
  const [gTest, setGTest] = useState<TestState>({ status: "idle", message: "" });

  async function handleGoogleJsonUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 512 * 1024) {
        setGTest({
          status: "error",
          message: "Ukuran berkas JSON terlalu besar (maks. 512 KB).",
        });
        return;
      }
      const text = await file.text();
      const parsed = parseGoogleOAuthCredentialsJson(text);
      if (!parsed.ok) {
        setGTest({ status: "error", message: parsed.error });
        return;
      }

      setGClientId(parsed.clientId);
      setGClientSecret(parsed.clientSecret);
      setGEnabled(true);
      setGJsonFileName(file.name);

      const details: string[] = [
        `Berkas "${file.name}" berhasil dibaca${parsed.projectId ? ` (Project: ${parsed.projectId})` : ""}.`,
        'Client ID & Client Secret terisi otomatis — klik "Simpan Google OAuth" untuk menyimpan.',
      ];
      if (parsed.warning) {
        details.push(parsed.warning);
      }
      setGTest({ status: "ok", message: details.join(" ") });
    } catch {
      setGTest({
        status: "error",
        message: "Gagal membaca berkas JSON Google OAuth.",
      });
    } finally {
      e.target.value = "";
    }
  }

  // GitHub OAuth & API Form
  const [ghEnabled, setGhEnabled] = useState(initialData.githubOauth.enabled);
  const [ghClientId, setGhClientId] = useState(initialData.githubOauth.clientId);
  const [ghClientSecret, setGhClientSecret] = useState("");
  const [ghApiToken, setGhApiToken] = useState("");
  const [ghUsername, setGhUsername] = useState(initialData.githubOauth.username);
  const [ghSaving, setGhSaving] = useState(false);
  const [ghTest, setGhTest] = useState<TestState>({ status: "idle", message: "" });

  // Gemini AI Studio Form
  const [gemEnabled, setGemEnabled] = useState(initialData.geminiAi.enabled);
  const [gemApiKey, setGemApiKey] = useState("");
  const [gemModel, setGemModel] = useState<GeminiModelId>(
    initialData.geminiAi.model
  );
  const [gemSaving, setGemSaving] = useState(false);
  const [gemTest, setGemTest] = useState<TestState>({
    status: "idle",
    message: "",
  });

  async function runConnectionTest(provider: "google" | "github" | "gemini") {
    const setTest =
      provider === "google"
        ? setGTest
        : provider === "github"
          ? setGhTest
          : setGemTest;

    setTest({ status: "testing", message: "Menghubungi API..." });
    try {
      const res = await fetch("/api/admin/settings/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        connected?: boolean;
        message?: string;
        error?: string;
      };
      if (data.ok && data.connected) {
        setTest({
          status: "ok",
          message: data.message ?? "Koneksi API berhasil.",
        });
      } else {
        setTest({
          status: "error",
          message: data.message ?? data.error ?? "Koneksi API gagal.",
        });
      }
    } catch {
      setTest({
        status: "error",
        message: "Gagal menghubungi server saat uji koneksi.",
      });
    }
  }

  async function saveGoogle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGSaving(true);
    try {
      const res = await fetch("/api/admin/settings/integrations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "google",
          enabled: gEnabled,
          clientId: gClientId,
          clientSecret: gClientSecret || undefined,
          allowedDomain: gDomain,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        integrations?: PublicIntegrationsView;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setGTest({
          status: "error",
          message: data.error ?? "Gagal menyimpan Google OAuth.",
        });
      } else {
        if (data.integrations) setView(data.integrations);
        setGClientSecret("");
        setGTest({
          status: "ok",
          message: "Pengaturan Google OAuth disimpan (terenkripsi AES-256-GCM).",
        });
        router.refresh();
      }
    } finally {
      setGSaving(false);
    }
  }

  async function saveGithub(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGhSaving(true);
    try {
      const res = await fetch("/api/admin/settings/integrations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "github",
          enabled: ghEnabled,
          clientId: ghClientId,
          clientSecret: ghClientSecret || undefined,
          apiToken: ghApiToken || undefined,
          username: ghUsername,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        integrations?: PublicIntegrationsView;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setGhTest({
          status: "error",
          message: data.error ?? "Gagal menyimpan GitHub OAuth.",
        });
      } else {
        if (data.integrations) setView(data.integrations);
        setGhClientSecret("");
        setGhApiToken("");
        setGhTest({
          status: "ok",
          message: "Pengaturan GitHub OAuth & API disimpan.",
        });
        router.refresh();
      }
    } finally {
      setGhSaving(false);
    }
  }

  async function saveGemini(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGemSaving(true);
    try {
      const res = await fetch("/api/admin/settings/integrations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "gemini",
          enabled: gemEnabled,
          apiKey: gemApiKey || undefined,
          model: gemModel,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        integrations?: PublicIntegrationsView;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setGemTest({
          status: "error",
          message: data.error ?? "Gagal menyimpan Gemini API.",
        });
      } else {
        if (data.integrations) setView(data.integrations);
        setGemApiKey("");
        setGemTest({
          status: "ok",
          message: "Konfigurasi Google AI Studio (Gemini API) disimpan.",
        });
        router.refresh();
      }
    } finally {
      setGemSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* BARIS 1: GOOGLE OAUTH & GITHUB OAUTH */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Google OAuth SSO */}
        <Card className="flex flex-col justify-between space-y-4 p-5 sm:p-6">
          <form onSubmit={saveGoogle} className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-bold text-primary">
                  Google OAuth SSO
                </h2>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  Kredensial Google Cloud OAuth 2.0 untuk login SSO admin.
                </p>
              </div>
              <StatusPill
                configured={view.googleOauth.configured}
                enabled={gEnabled}
                testStatus={gTest.status}
              />
            </div>

            <div className="space-y-3">
              {/* Upload File JSON Setelan Google OAuth */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-dashed border-outline-variant bg-surface-low/80 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-on-surface">
                    Impor File JSON Google OAuth
                  </p>
                  <p className="truncate text-[11px] text-on-surface-variant">
                    {gJsonFileName
                      ? `Terpilih: ${gJsonFileName}`
                      : "Unggah client_secret_*.json dari Google Cloud Console untuk isi otomatis."}
                  </p>
                </div>
                <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-[9px] border border-secondary/50 bg-primary-container/50 px-3 py-1.5 text-xs font-semibold text-secondary transition-colors hover:border-secondary">
                  <span>↑ Upload JSON</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => void handleGoogleJsonUpload(e)}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-on-surface">
                  Google Client ID
                </label>
                <input
                  type="text"
                  value={gClientId}
                  onChange={(e) => setGClientId(e.target.value)}
                  placeholder="xxxx.apps.googleusercontent.com"
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-on-surface">
                  Google Client Secret{" "}
                  {view.googleOauth.hasSecret ? (
                    <span className="font-code text-[10px] text-[var(--status-release)]">
                      (tersimpan · kosongkan jika tidak diubah)
                    </span>
                  ) : null}
                </label>
                <input
                  type="password"
                  value={gClientSecret}
                  onChange={(e) => setGClientSecret(e.target.value)}
                  placeholder={
                    view.googleOauth.hasSecret
                      ? "••••••••••••••••••••"
                      : "GOCSPX-..."
                  }
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface">
                    Domain Email Diizinkan
                  </label>
                  <input
                    type="text"
                    value={gDomain}
                    onChange={(e) => setGDomain(e.target.value)}
                    placeholder="jawadev.id (opsional)"
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface">
                    Authorized Redirect URI
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={`${baseUrl}/api/admin/auth/oauth/google/callback`}
                    className="w-full rounded-[10px] border border-outline-variant/70 bg-surface-low px-3 py-2 font-code text-[11px] text-on-surface-variant"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-on-surface">
                <input
                  type="checkbox"
                  checked={gEnabled}
                  onChange={(e) => setGEnabled(e.target.checked)}
                  className="h-4 w-4 accent-secondary"
                />
                <span>Aktifkan Integrasi Google OAuth</span>
              </label>
            </div>

            {gTest.message ? (
              <p
                role="status"
                className={`rounded-[10px] px-3 py-2 text-[11px] font-medium ${
                  gTest.status === "error"
                    ? "bg-error-container text-on-error-container"
                    : "bg-surface-low text-on-surface"
                }`}
              >
                {gTest.message}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-outline-variant/60 pt-3">
              <button
                type="button"
                disabled={gTest.status === "testing"}
                onClick={() => void runConnectionTest("google")}
                className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface hover:border-secondary hover:text-secondary disabled:opacity-50"
              >
                Uji Koneksi API
              </button>
              <button
                type="submit"
                disabled={gSaving}
                className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:opacity-90 disabled:opacity-50"
              >
                {gSaving ? "Menyimpan..." : "Simpan Google OAuth"}
              </button>
            </div>
          </form>
        </Card>

        {/* GitHub OAuth & API */}
        <Card className="flex flex-col justify-between space-y-4 p-5 sm:p-6">
          <form onSubmit={saveGithub} className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-heading text-base font-bold text-primary">
                  GitHub OAuth &amp; REST API
                </h2>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  Kredensial GitHub OAuth App &amp; Token API untuk SSO dan
                  Import Proyek GitHub.
                </p>
              </div>
              <StatusPill
                configured={view.githubOauth.configured}
                enabled={ghEnabled}
                testStatus={ghTest.status}
              />
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface">
                    GitHub Client ID
                  </label>
                  <input
                    type="text"
                    value={ghClientId}
                    onChange={(e) => setGhClientId(e.target.value)}
                    placeholder="Ov23li..."
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface">
                    Username GitHub Utama
                  </label>
                  <input
                    type="text"
                    value={ghUsername}
                    onChange={(e) => setGhUsername(e.target.value)}
                    placeholder="jawadev"
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface">
                    GitHub Client Secret{" "}
                    {view.githubOauth.hasSecret ? (
                      <span className="font-code text-[10px] text-[var(--status-release)]">
                        (tersimpan)
                      </span>
                    ) : null}
                  </label>
                  <input
                    type="password"
                    value={ghClientSecret}
                    onChange={(e) => setGhClientSecret(e.target.value)}
                    placeholder={
                      view.githubOauth.hasSecret
                        ? "••••••••••••••••"
                        : "Client Secret..."
                    }
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-on-surface">
                    GitHub API Token (PAT){" "}
                    {view.githubOauth.hasApiToken ? (
                      <span className="font-code text-[10px] text-[var(--status-release)]">
                        (tersimpan)
                      </span>
                    ) : null}
                  </label>
                  <input
                    type="password"
                    value={ghApiToken}
                    onChange={(e) => setGhApiToken(e.target.value)}
                    placeholder={
                      view.githubOauth.hasApiToken
                        ? "ghp_••••••••••••"
                        : "ghp_... (opsional)"
                    }
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-on-surface">
                  Authorization Callback URL
                </label>
                <input
                  type="text"
                  readOnly
                  value={`${baseUrl}/api/admin/auth/oauth/github/callback`}
                  className="w-full rounded-[10px] border border-outline-variant/70 bg-surface-low px-3 py-2 font-code text-[11px] text-on-surface-variant"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-on-surface">
                <input
                  type="checkbox"
                  checked={ghEnabled}
                  onChange={(e) => setGhEnabled(e.target.checked)}
                  className="h-4 w-4 accent-secondary"
                />
                <span>Aktifkan Integrasi GitHub OAuth &amp; Import API</span>
              </label>
            </div>

            {ghTest.message ? (
              <p
                role="status"
                className={`rounded-[10px] px-3 py-2 text-[11px] font-medium ${
                  ghTest.status === "error"
                    ? "bg-error-container text-on-error-container"
                    : "bg-surface-low text-on-surface"
                }`}
              >
                {ghTest.message}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-outline-variant/60 pt-3">
              <button
                type="button"
                disabled={ghTest.status === "testing"}
                onClick={() => void runConnectionTest("github")}
                className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface hover:border-secondary hover:text-secondary disabled:opacity-50"
              >
                Uji Koneksi API
              </button>
              <button
                type="submit"
                disabled={ghSaving}
                className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:opacity-90 disabled:opacity-50"
              >
                {ghSaving ? "Menyimpan..." : "Simpan GitHub OAuth"}
              </button>
            </div>
          </form>
        </Card>
      </div>

      {/* BARIS 2: GOOGLE AI STUDIO — GEMINI API */}
      <Card className="space-y-4 p-5 sm:p-6">
        <form onSubmit={saveGemini} className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-heading text-lg font-bold text-primary">
                  Google AI Studio — Gemini API
                </h2>
                <span className="rounded-full bg-primary-container px-2.5 py-0.5 font-code text-[11px] font-semibold text-secondary">
                  AI Content Generator
                </span>
              </div>
              <p className="mt-0.5 text-xs text-on-surface-variant">
                Hubungkan API Key dari Google AI Studio untuk men-generate
                otomatis deskripsi proyek, fitur, panduan instalasi, serta
                artikel blog langsung dari editor CMS.
              </p>
            </div>
            <StatusPill
              configured={view.geminiAi.configured}
              enabled={gemEnabled}
              testStatus={gemTest.status}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                Gemini API Key{" "}
                {view.geminiAi.hasApiKey ? (
                  <span className="font-code text-[10px] text-[var(--status-release)]">
                    ({view.geminiAi.apiKeyMasked} · tersimpan terenkripsi)
                  </span>
                ) : null}
              </label>
              <input
                type="password"
                value={gemApiKey}
                onChange={(e) => setGemApiKey(e.target.value)}
                placeholder={
                  view.geminiAi.hasApiKey
                    ? "Kosongkan jika tidak mengubah key..."
                    : "AIzaSy..."
                }
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-xs text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-on-surface">
                Model Gemini
              </label>
              <select
                value={gemModel}
                onChange={(e) => setGemModel(e.target.value as GeminiModelId)}
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-xs font-semibold text-on-surface focus:border-secondary focus:outline-none"
              >
                {MODEL_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-on-surface">
            <input
              type="checkbox"
              checked={gemEnabled}
              onChange={(e) => setGemEnabled(e.target.checked)}
              className="h-4 w-4 accent-secondary"
            />
            <span>
              Aktifkan tombol ✨ Generate dengan Gemini AI di editor Proyek &amp;
              Artikel
            </span>
          </label>

          {gemTest.message ? (
            <p
              role="status"
              className={`rounded-[10px] px-3 py-2 text-xs font-medium ${
                gemTest.status === "error"
                  ? "bg-error-container text-on-error-container"
                  : "bg-surface-low text-on-surface"
              }`}
            >
              {gemTest.message}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/60 pt-3">
            <span className="text-[11px] text-on-surface-variant">
              Sumber aktif:{" "}
              <code className="font-code font-semibold text-primary">
                {view.geminiAi.source === "db"
                  ? "Database (AES-256-GCM)"
                  : view.geminiAi.source === "env"
                    ? "Environment (.env / Vercel)"
                    : "Belum dikonfigurasi"}
              </code>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={gemTest.status === "testing"}
                onClick={() => void runConnectionTest("gemini")}
                className="rounded-[10px] border border-outline-variant bg-surface-card px-3.5 py-2 text-xs font-semibold text-on-surface hover:border-secondary hover:text-secondary disabled:opacity-50"
              >
                Uji Koneksi Gemini
              </button>
              <button
                type="submit"
                disabled={gemSaving}
                className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:opacity-90 disabled:opacity-50"
              >
                {gemSaving ? "Menyimpan..." : "Simpan Gemini API"}
              </button>
            </div>
          </div>
        </form>
      </Card>
    </div>
  );
}
