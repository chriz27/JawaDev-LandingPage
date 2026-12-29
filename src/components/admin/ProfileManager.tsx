"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { Card } from "@/components/ui/Card";
import { UserAvatar, isCustomAvatarUrl } from "@/components/ui/UserAvatar";
import { buildBackupFileName } from "@/lib/auth/backup-codes-file";
import { evaluatePasswordStrength } from "@/lib/cms/admin-users";

interface SessionItem {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
  isCurrent: boolean;
}

interface ProfileManagerProps {
  initialProfile: {
    name: string;
    username: string;
    email: string;
    bio: string;
    avatarUrl: string;
    roleName: string;
  };
  initialSecurity: {
    singleSessionOnly: boolean;
    twoFactorEnabled: boolean;
    remainingBackupCodes: number;
    ssoGoogleEnabled: boolean;
    ssoGoogleEmail: string;
    googleSsoEnvReady: boolean;
    ssoGithubEnabled: boolean;
    ssoGithubUsername: string;
    githubSsoEnvReady: boolean;
  };
  initialSessions: SessionItem[];
}

export function ProfileManager({
  initialProfile,
  initialSecurity,
  initialSessions,
}: ProfileManagerProps) {
  const router = useRouter();

  // Profile & Avatar state
  const [name, setName] = useState(initialProfile.name);
  const [username, setUsername] = useState(initialProfile.username);
  const [email, setEmail] = useState(initialProfile.email);
  const [bio, setBio] = useState(initialProfile.bio);
  const [avatarUrl, setAvatarUrl] = useState(initialProfile.avatarUrl);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const newPasswordStrength = evaluatePasswordStrength(newPassword);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // 2FA TOTP state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(
    initialSecurity.twoFactorEnabled
  );
  const [remainingBackupCodes, setRemainingBackupCodes] = useState(
    initialSecurity.remainingBackupCodes
  );
  const [pending2fa, setPending2fa] = useState<{
    secret: string;
    otpauthUri: string;
    qrDataUrl?: string;
  } | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [verifyCode2fa, setVerifyCode2fa] = useState("");
  const [newBackupCodes, setNewBackupCodes] = useState<string[] | null>(null);
  const [encryptedBackupFile, setEncryptedBackupFile] = useState<{
    filename: string;
    jsonContent: string;
  } | null>(null);
  const [copiedBackupCodes, setCopiedBackupCodes] = useState(false);

  function handleDownloadBackupCodes() {
    if (!encryptedBackupFile && (!newBackupCodes || newBackupCodes.length === 0)) {
      return;
    }
    const filename =
      encryptedBackupFile?.filename ||
      buildBackupFileName(username || "admin", "jawadev");
    const content =
      encryptedBackupFile?.jsonContent ||
      JSON.stringify({ codes: newBackupCodes }, null, 2);
    const blob = new Blob([content], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
  const [reset2faPassword, setReset2faPassword] = useState("");
  const [showReset2faForm, setShowReset2faForm] = useState(false);
  const [busy2fa, setBusy2fa] = useState(false);
  const [feedback2fa, setFeedback2fa] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Google SSO state
  const [ssoGoogleEnabled, setSsoGoogleEnabled] = useState(
    initialSecurity.ssoGoogleEnabled
  );
  const [ssoGoogleEmail, setSsoGoogleEmail] = useState(
    initialSecurity.ssoGoogleEmail
  );
  const [busySso, setBusySso] = useState(false);
  const [feedbackSso, setFeedbackSso] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // GitHub OAuth SSO state
  const [ssoGithubEnabled, setSsoGithubEnabled] = useState(
    initialSecurity.ssoGithubEnabled
  );
  const [ssoGithubUsername, setSsoGithubUsername] = useState(
    initialSecurity.ssoGithubUsername
  );
  const [busyGithubSso, setBusyGithubSso] = useState(false);
  const [feedbackGithubSso, setFeedbackGithubSso] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Session Policy & Active Sessions state
  const [singleSessionOnly, setSingleSessionOnly] = useState(
    initialSecurity.singleSessionOnly
  );
  const [policyBusy, setPolicyBusy] = useState(false);
  const [sessions, setSessions] = useState(initialSessions);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [sessionFeedback, setSessionFeedback] = useState<string | null>(null);

  async function handleAvatarUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setProfileFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/media", { method: "POST", body: fd });
      const data = (await res.json()) as {
        ok?: boolean;
        media?: { url: string };
        error?: string;
      };
      if (!res.ok || !data.ok || !data.media) {
        setProfileFeedback({
          type: "error",
          text: data.error ?? "Gagal mengunggah foto profil.",
        });
      } else {
        setAvatarUrl(data.media.url);
        setProfileFeedback({
          type: "success",
          text: "Foto profil diunggah. Klik Simpan Profil Saya untuk menerapkan.",
        });
      }
    } catch {
      setProfileFeedback({
        type: "error",
        text: "Terjadi kesalahan jaringan saat mengunggah foto.",
      });
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  }

  async function handleSaveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileSaving(true);
    setProfileFeedback(null);

    try {
      const res = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, email, bio, avatarUrl }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setProfileFeedback({
          type: "error",
          text: data.error ?? "Gagal menyimpan profil.",
        });
      } else {
        setProfileFeedback({
          type: "success",
          text: "Profil dan foto avatar berhasil diperbarui.",
        });
        router.refresh();
      }
    } catch {
      setProfileFeedback({
        type: "error",
        text: "Terjadi kesalahan jaringan saat menyimpan profil.",
      });
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleChangePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPasswordSaving(true);
    setPasswordFeedback(null);

    try {
      const res = await fetch("/api/admin/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setPasswordFeedback({
          type: "error",
          text: data.error ?? "Gagal memperbarui kata sandi.",
        });
      } else {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setPasswordFeedback({
          type: "success",
          text: data.message ?? "Kata sandi berhasil diperbarui.",
        });
        setSessions((prev) => prev.filter((s) => s.isCurrent));
        router.refresh();
      }
    } catch {
      setPasswordFeedback({
        type: "error",
        text: "Terjadi kesalahan jaringan saat memperbarui kata sandi.",
      });
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handleStart2faSetup() {
    setBusy2fa(true);
    setFeedback2fa(null);
    setNewBackupCodes(null);
    try {
      const res = await fetch("/api/admin/profile/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setup_2fa" }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        secret?: string;
        otpauthUri?: string;
        qrDataUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.secret || !data.otpauthUri) {
        setFeedback2fa({
          type: "error",
          text: data.error ?? "Gagal memulai setup 2FA.",
        });
      } else {
        setPending2fa({
          secret: data.secret,
          otpauthUri: data.otpauthUri,
          qrDataUrl: data.qrDataUrl,
        });
        setCopiedSecret(false);
        setVerifyCode2fa("");
      }
    } finally {
      setBusy2fa(false);
    }
  }

  async function handleVerifyEnable2fa(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pending2fa) return;
    setBusy2fa(true);
    setFeedback2fa(null);
    try {
      const res = await fetch("/api/admin/profile/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_enable_2fa",
          secret: pending2fa.secret,
          code: verifyCode2fa,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        backupCodes?: string[];
        encryptedBackupFile?: {
          filename: string;
          jsonContent: string;
        };
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setFeedback2fa({
          type: "error",
          text: data.error ?? "Kode 2FA tidak valid.",
        });
      } else {
        setTwoFactorEnabled(true);
        setPending2fa(null);
        setVerifyCode2fa("");
        setNewBackupCodes(data.backupCodes ?? null);
        setEncryptedBackupFile(data.encryptedBackupFile ?? null);
        setRemainingBackupCodes(data.backupCodes?.length ?? 6);
        setFeedback2fa({
          type: "success",
          text: "2FA berhasil diaktifkan! Unduh file kode cadangan terenkripsi (.json) dan simpan di tempat aman.",
        });
        router.refresh();
      }
    } finally {
      setBusy2fa(false);
    }
  }

  async function handleReset2fa(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy2fa(true);
    setFeedback2fa(null);
    try {
      const res = await fetch("/api/admin/profile/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset_2fa",
          currentPassword: reset2faPassword,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFeedback2fa({
          type: "error",
          text: data.error ?? "Gagal mereset 2FA.",
        });
      } else {
        setTwoFactorEnabled(false);
        setRemainingBackupCodes(0);
        setNewBackupCodes(null);
        setReset2faPassword("");
        setShowReset2faForm(false);
        setFeedback2fa({
          type: "success",
          text: "Pengaturan 2FA berhasil direset & dinonaktifkan.",
        });
        router.refresh();
      }
    } finally {
      setBusy2fa(false);
    }
  }

  async function handleSaveSso(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusySso(true);
    setFeedbackSso(null);
    try {
      const res = await fetch("/api/admin/profile/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_sso",
          ssoGoogleEnabled,
          ssoGoogleEmail,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFeedbackSso({
          type: "error",
          text: data.error ?? "Gagal menyimpan pengaturan SSO.",
        });
      } else {
        setFeedbackSso({
          type: "success",
          text: "Pengaturan Google SSO berhasil disimpan.",
        });
        router.refresh();
      }
    } finally {
      setBusySso(false);
    }
  }

  async function handleResetSso() {
    setBusySso(true);
    setFeedbackSso(null);
    try {
      const res = await fetch("/api/admin/profile/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_sso" }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFeedbackSso({
          type: "error",
          text: data.error ?? "Gagal mereset SSO.",
        });
      } else {
        setSsoGoogleEnabled(false);
        setSsoGoogleEmail(email);
        setFeedbackSso({
          type: "success",
          text: "Tautan Google SSO berhasil direset.",
        });
        router.refresh();
      }
    } finally {
      setBusySso(false);
    }
  }

  async function handleSaveGithubSso(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusyGithubSso(true);
    setFeedbackGithubSso(null);
    try {
      const res = await fetch("/api/admin/profile/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_github_sso",
          ssoGithubEnabled,
          ssoGithubUsername: ssoGithubUsername.replace(/^@/, ""),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFeedbackGithubSso({
          type: "error",
          text: data.error ?? "Gagal menyimpan pengaturan GitHub OAuth SSO.",
        });
      } else {
        setFeedbackGithubSso({
          type: "success",
          text: "Pengaturan GitHub OAuth SSO berhasil disimpan.",
        });
        router.refresh();
      }
    } finally {
      setBusyGithubSso(false);
    }
  }

  async function handleResetGithubSso() {
    setBusyGithubSso(true);
    setFeedbackGithubSso(null);
    try {
      const res = await fetch("/api/admin/profile/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_github_sso" }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFeedbackGithubSso({
          type: "error",
          text: data.error ?? "Gagal mereset GitHub OAuth SSO.",
        });
      } else {
        setSsoGithubEnabled(false);
        setSsoGithubUsername("");
        setFeedbackGithubSso({
          type: "success",
          text: "Tautan GitHub OAuth SSO berhasil direset.",
        });
        router.refresh();
      }
    } finally {
      setBusyGithubSso(false);
    }
  }

  async function handleChangeSessionPolicy(nextSingle: boolean) {
    if (policyBusy || nextSingle === singleSessionOnly) return;
    setPolicyBusy(true);
    setSessionFeedback(null);
    try {
      const res = await fetch("/api/admin/profile/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_session_policy",
          singleSessionOnly: nextSingle,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        revokedOthers?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setSessionFeedback(data.error ?? "Gagal mengubah kebijakan sesi.");
      } else {
        setSingleSessionOnly(nextSingle);
        if (nextSingle) {
          setSessions((prev) => prev.filter((s) => s.isCurrent));
          setSessionFeedback(
            `Mode Hanya 1 Sesi Aktif diterapkan (${data.revokedOthers ?? 0} perangkat lain dikeluarkan).`
          );
        } else {
          setSessionFeedback(
            "Mode Multi-Perangkat diterapkan (boleh login di lebih dari 1 perangkat)."
          );
        }
        router.refresh();
      }
    } finally {
      setPolicyBusy(false);
    }
  }

  async function handleRevokeSessions(mode: "others" | "single", id?: string) {
    setSessionBusy(true);
    setSessionFeedback(null);
    try {
      const res = await fetch("/api/admin/profile/sessions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "single"
            ? { mode: "single", sessionId: id }
            : { mode: "others" }
        ),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        revokedCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setSessionFeedback(data.error ?? "Gagal memutus sesi.");
      } else {
        if (mode === "others") {
          setSessions((prev) => prev.filter((s) => s.isCurrent));
          setSessionFeedback(
            `${data.revokedCount ?? 0} sesi perangkat lain berhasil diputus.`
          );
        } else if (id) {
          setSessions((prev) => prev.filter((s) => s.id !== id));
          setSessionFeedback("Sesi berhasil diputus.");
        }
      }
    } catch {
      setSessionFeedback("Terjadi kesalahan jaringan.");
    } finally {
      setSessionBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. INFORMASI AKUN + GANTI AVATAR / FOTO PROFIL */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-semibold text-primary">
              Informasi Akun &amp; Foto Profil
            </h2>
            <p className="mt-1 text-xs text-on-surface-variant">
              Perbarui foto avatar, nama tampilan, username, email, dan catatan
              penulis Anda.
            </p>
          </div>
          <span className="rounded-full bg-primary-container px-3 py-1 text-xs font-semibold text-secondary">
            {initialProfile.roleName}
          </span>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-5 space-y-5">
          {/* Avatar Picker */}
          <div className="flex flex-wrap items-center gap-4 rounded-[14px] border border-outline-variant/80 bg-surface-low p-4">
            <UserAvatar
              src={avatarUrl}
              alt={`Foto profil ${name}`}
              size="lg"
              className="border-2"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-xs font-semibold text-on-surface">
                Foto Profil / Avatar Admin
              </p>
              <p className="text-[11px] text-on-surface-variant">
                Rekomendasi{" "}
                <strong className="font-code text-on-surface">
                  400 × 400 px (1:1)
                </strong>{" "}
                · Format JPG, PNG, atau WebP (maks. 2 MB). Bila kosong, tampil
                ikon profil standar.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs font-semibold text-on-surface transition-colors hover:border-secondary hover:text-secondary">
                  <span>
                    {uploadingAvatar ? "Mengunggah..." : "↑ Ganti Foto Profil"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingAvatar}
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
                {isCustomAvatarUrl(avatarUrl) ? (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl("")}
                    className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs font-semibold text-on-surface-variant hover:border-red-500/60 hover:text-red-600"
                  >
                    Hapus Foto
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-name"
                className="block text-xs font-semibold text-on-surface"
              >
                Nama Tampilan
              </label>
              <input
                id="profile-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-username"
                className="block text-xs font-semibold text-on-surface"
              >
                Username
              </label>
              <input
                id="profile-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-sm text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-email"
                className="block text-xs font-semibold text-on-surface"
              >
                Email Admin
              </label>
              <input
                id="profile-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-bio"
              className="block text-xs font-semibold text-on-surface"
            >
              Bio / Catatan Penulis Artikel
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {profileFeedback ? (
              <p
                role="status"
                className={`text-xs font-medium ${
                  profileFeedback.type === "success"
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {profileFeedback.text}
              </p>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={profileSaving}
              className="rounded-[12px] bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {profileSaving ? "Menyimpan..." : "Simpan Profil Saya"}
            </button>
          </div>
        </form>
      </Card>

      {/* 2. PENGATURAN 2FA (TOTP) & GOOGLE SSO */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 2FA TOTP Card */}
        <Card className="flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-heading text-lg font-semibold text-primary">
                  Autentikasi Dua Faktor (2FA)
                </h2>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  Standar TOTP (RFC 6238) — mendukung semua aplikasi autentikator
                  (Google Authenticator, Microsoft Authenticator, Authy, Apple
                  Passwords, 1Password, Bitwarden, Aegis, dll.) beserta kode
                  cadangan.
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  twoFactorEnabled
                    ? "bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
                    : "bg-[var(--status-plan-bg)] text-[var(--status-plan)] dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {twoFactorEnabled ? "Aktif" : "Nonaktif"}
              </span>
            </div>

            {feedback2fa ? (
              <p
                role="status"
                className={`rounded-[10px] border px-3 py-2 text-xs font-medium ${
                  feedback2fa.type === "success"
                    ? "border-emerald-500/40 bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
                    : "border-red-500/40 bg-error-container text-on-error-container"
                }`}
              >
                {feedback2fa.text}
              </p>
            ) : null}

            {/* Setup Baru 2FA */}
            {!twoFactorEnabled && !pending2fa ? (
              <div className="space-y-3 rounded-[12px] border border-outline-variant/70 bg-surface-low p-4 text-xs text-on-surface-variant">
                <p>
                  2FA belum aktif. Klik tombol di bawah untuk membuat secret key
                  TOTP baru dan menautkannya ke aplikasi Authenticator Anda.
                </p>
                <button
                  type="button"
                  disabled={busy2fa}
                  onClick={() => void handleStart2faSetup()}
                  className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:opacity-90 disabled:opacity-50"
                >
                  {busy2fa ? "Menyiapkan..." : "+ Buat Pengaturan 2FA"}
                </button>
              </div>
            ) : null}

            {/* Langkah Verifikasi QR Code & Secret 2FA */}
            {pending2fa ? (
              <form
                onSubmit={handleVerifyEnable2fa}
                className="space-y-4 rounded-[12px] border border-secondary/40 bg-surface-low p-4 text-xs"
              >
                <div className="space-y-1">
                  <p className="font-semibold text-on-surface">
                    1. Pindai QR Code dengan aplikasi Autentikator Anda:
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    Mendukung Google Authenticator, Microsoft Authenticator,
                    Authy, Apple Passwords, 1Password, Bitwarden, Aegis, Ente
                    Auth, dan semua aplikasi 2FA standar TOTP.
                  </p>
                </div>

                <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                  {pending2fa.qrDataUrl ? (
                    <div className="shrink-0 rounded-[14px] border border-outline-variant bg-white p-2.5 shadow-xs">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={pending2fa.qrDataUrl}
                        alt="QR Code Autentikasi 2FA TOTP"
                        width={176}
                        height={176}
                        className="h-44 w-44 rounded-[6px]"
                      />
                    </div>
                  ) : null}

                  <div className="w-full min-w-0 flex-1 space-y-2">
                    <p className="text-[11px] font-semibold text-on-surface-variant">
                      Tidak bisa scan QR? Masukkan kunci penyiapan secara manual
                      (Tipe: Time-based / 30 detik / 6 digit):
                    </p>
                    <div className="flex items-center justify-between gap-2 rounded-[8px] border border-outline-variant bg-surface-card p-2.5">
                      <code className="font-code text-xs font-bold tracking-wider break-all text-primary">
                        {pending2fa.secret.replace(/(.{4})/g, "$1 ").trim()}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard
                            ?.writeText(pending2fa.secret)
                            .then(() => {
                              setCopiedSecret(true);
                              setTimeout(() => setCopiedSecret(false), 2000);
                            });
                        }}
                        className="shrink-0 rounded-[6px] border border-outline-variant bg-surface-low px-2 py-1 text-[11px] font-semibold text-on-surface hover:border-secondary hover:text-secondary"
                      >
                        {copiedSecret ? "✓ Disalin" : "Salin"}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-outline-variant/60 pt-3">
                  <label
                    htmlFor="verify-2fa-code"
                    className="block font-semibold text-on-surface"
                  >
                    2. Masukkan kode 6 digit dari aplikasi Autentikator:
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="verify-2fa-code"
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={8}
                      value={verifyCode2fa}
                      onChange={(e) => setVerifyCode2fa(e.target.value)}
                      placeholder="123456"
                      className="w-36 rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 font-code text-sm tracking-widest text-on-surface focus:border-secondary focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={busy2fa}
                      className="rounded-[10px] bg-secondary px-4 py-2 text-xs font-semibold text-on-secondary hover:opacity-90 disabled:opacity-50"
                    >
                      {busy2fa ? "Memverifikasi..." : "Verifikasi & Aktifkan"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPending2fa(null)}
                      className="rounded-[10px] border border-outline-variant px-3 py-2 text-xs font-semibold text-on-surface-variant"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              </form>
            ) : null}

            {/* Tampilkan Backup Codes Sekali Saja + Unduh File (.txt) */}
            {newBackupCodes ? (
              <div className="space-y-3 rounded-[12px] border border-amber-500/40 bg-[var(--status-progress-bg)] p-4 text-xs dark:bg-amber-950/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-[var(--status-progress)] dark:text-amber-300">
                    Kode Cadangan (Backup Codes — Simpan Sekarang!):
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard
                          ?.writeText(newBackupCodes.join("\n"))
                          .then(() => {
                            setCopiedBackupCodes(true);
                            setTimeout(() => setCopiedBackupCodes(false), 2000);
                          });
                      }}
                      className="rounded-[8px] border border-amber-500/50 bg-surface-card px-2.5 py-1 text-[11px] font-semibold text-on-surface hover:border-secondary hover:text-secondary"
                    >
                      {copiedBackupCodes ? "✓ Disalin" : "Salin Semua"}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadBackupCodes}
                      className="rounded-[8px] bg-primary px-3 py-1 text-[11px] font-semibold text-on-primary hover:opacity-90"
                    >
                      ↓ Unduh File Terenkripsi (.json)
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 font-code font-semibold text-on-surface sm:grid-cols-3">
                  {newBackupCodes.map((code) => (
                    <span
                      key={code}
                      className="rounded bg-surface-card px-2 py-1 text-center"
                    >
                      {code}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-on-surface-variant">
                  Berkas{" "}
                  <code className="font-code">
                    {encryptedBackupFile?.filename ||
                      buildBackupFileName(username || "admin", "jawadev")}
                  </code>{" "}
                  dienkripsi dengan <strong>AES-256-GCM</strong> (tidak dapat
                  dibaca pihak luar) dan bisa langsung diunggah di{" "}
                  <code className="font-code">/meadmin</code> bila autentikator
                  HP bermasalah.
                </p>
              </div>
            ) : null}

            {/* Status Aktif + Tombol Reset 2FA */}
            {twoFactorEnabled ? (
              <div className="space-y-3 rounded-[12px] border border-outline-variant/70 bg-surface-low p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">
                    Sisa Kode Cadangan (Backup)
                  </span>
                  <span className="font-code font-bold text-primary">
                    {remainingBackupCodes} kode
                  </span>
                </div>

                {!showReset2faForm ? (
                  <button
                    type="button"
                    onClick={() => setShowReset2faForm(true)}
                    className="rounded-[10px] border border-amber-500/50 bg-[var(--status-progress-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--status-progress)] hover:opacity-90 dark:bg-amber-950/60 dark:text-amber-300"
                  >
                    ↻ Reset / Nonaktifkan 2FA
                  </button>
                ) : (
                  <form onSubmit={handleReset2fa} className="space-y-2.5 pt-1">
                    <label
                      htmlFor="reset-2fa-pass"
                      className="block font-semibold text-on-surface"
                    >
                      Konfirmasi Kata Sandi Saat Ini untuk Reset 2FA:
                    </label>
                    <input
                      id="reset-2fa-pass"
                      type="password"
                      required
                      value={reset2faPassword}
                      onChange={(e) => setReset2faPassword(e.target.value)}
                      placeholder="Masukkan kata sandi saat ini..."
                      className="w-full rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs text-on-surface focus:border-secondary focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={busy2fa}
                        className="rounded-[10px] bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                      >
                        {busy2fa ? "Mereset..." : "Konfirmasi Reset 2FA"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowReset2faForm(false);
                          setReset2faPassword("");
                        }}
                        className="rounded-[10px] border border-outline-variant px-3 py-2 text-xs font-semibold text-on-surface-variant"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : null}
          </div>
        </Card>

        {/* Google SSO Card */}
        <Card className="flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-heading text-lg font-semibold text-primary">
                  Pengaturan Google SSO
                </h2>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  Tautkan atau reset email akun Google Workspace / Gmail untuk
                  autentikasi SSO admin.
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  ssoGoogleEnabled
                    ? "bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
                    : "bg-[var(--status-plan-bg)] text-[var(--status-plan)] dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {ssoGoogleEnabled ? "Tertaut" : "Nonaktif"}
              </span>
            </div>

            <div className="rounded-[12px] border border-outline-variant/70 bg-surface-low px-3.5 py-2.5 text-[11px] text-on-surface-variant">
              Status Kredensial Server:{" "}
              <strong
                className={
                  initialSecurity.googleSsoEnvReady
                    ? "text-[var(--status-release)]"
                    : "text-[var(--status-progress)]"
                }
              >
                {initialSecurity.googleSsoEnvReady
                  ? "GOOGLE_CLIENT_ID & SECRET Aktif"
                  : "Menunggu GOOGLE_CLIENT_ID & SECRET di .env / Vercel"}
              </strong>
            </div>

            <form onSubmit={handleSaveSso} className="space-y-3.5">
              <div className="space-y-1">
                <label
                  htmlFor="sso-google-email"
                  className="block text-xs font-semibold text-on-surface"
                >
                  Email Google Tertaut
                </label>
                <input
                  id="sso-google-email"
                  type="email"
                  required
                  value={ssoGoogleEmail}
                  onChange={(e) => setSsoGoogleEmail(e.target.value)}
                  placeholder="nama@gmail.com"
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-on-surface">
                <input
                  type="checkbox"
                  checked={ssoGoogleEnabled}
                  onChange={(e) => setSsoGoogleEnabled(e.target.checked)}
                  className="h-4 w-4 accent-secondary"
                />
                <span>Aktifkan penautan Google SSO untuk akun ini</span>
              </label>

              {feedbackSso ? (
                <p
                  role="status"
                  className={`text-xs font-medium ${
                    feedbackSso.type === "success"
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-red-600 dark:text-red-400"
                  }`}
                >
                  {feedbackSso.text}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={busySso}
                  onClick={() => void handleResetSso()}
                  className="rounded-[10px] border border-outline-variant bg-surface-card px-3.5 py-2 text-xs font-semibold text-on-surface-variant hover:border-red-500/60 hover:text-red-600 disabled:opacity-50"
                >
                  Reset SSO
                </button>
                <button
                  type="submit"
                  disabled={busySso}
                  className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:opacity-90 disabled:opacity-50"
                >
                  {busySso ? "Menyimpan..." : "Simpan Pengaturan SSO"}
                </button>
              </div>
            </form>
          </div>
        </Card>
      </div>

      {/* 2B. PENGATURAN LOGIN SSO OAUTH GITHUB */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-low text-primary">
              <svg
                className="h-5 w-5 fill-current"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.26 5.67.42.36.79 1.06.79 2.14 0 1.55-.01 2.8-.01 3.18 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
              </svg>
            </span>
            <div>
              <h2 className="font-heading text-lg font-semibold text-primary">
                Pengaturan Login SSO — GitHub OAuth
              </h2>
              <p className="mt-0.5 text-xs text-on-surface-variant">
                Tautkan akun GitHub Anda untuk login SSO menggunakan OAuth
                GitHub (atau reset tautan kapan saja).
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              ssoGithubEnabled
                ? "bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
                : "bg-[var(--status-plan-bg)] text-[var(--status-plan)] dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            {ssoGithubEnabled ? "Tertaut" : "Nonaktif"}
          </span>
        </div>

        <div className="rounded-[12px] border border-outline-variant/70 bg-surface-low px-3.5 py-2.5 text-[11px] text-on-surface-variant">
          Status Kredensial OAuth Server:{" "}
          <strong
            className={
              initialSecurity.githubSsoEnvReady
                ? "text-[var(--status-release)]"
                : "text-[var(--status-progress)]"
            }
          >
            {initialSecurity.githubSsoEnvReady
              ? "GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET Aktif"
              : "Menunggu GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET di .env / Vercel"}
          </strong>
        </div>

        <form onSubmit={handleSaveGithubSso} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-end">
            <div className="space-y-1">
              <label
                htmlFor="sso-github-username"
                className="block text-xs font-semibold text-on-surface"
              >
                Username GitHub Tertaut
              </label>
              <div className="flex items-center overflow-hidden rounded-[10px] border border-outline-variant bg-surface-low focus-within:border-secondary">
                <span className="px-3 font-code text-xs text-on-surface-variant">
                  github.com/
                </span>
                <input
                  id="sso-github-username"
                  type="text"
                  required
                  value={ssoGithubUsername}
                  onChange={(e) => setSsoGithubUsername(e.target.value)}
                  placeholder="jawadev"
                  className="min-w-0 flex-1 border-0 bg-transparent py-2 pr-3 font-code text-sm text-on-surface focus:outline-none"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-[10px] border border-outline-variant/70 bg-surface-low px-3.5 py-2.5 text-xs text-on-surface">
              <input
                type="checkbox"
                checked={ssoGithubEnabled}
                onChange={(e) => setSsoGithubEnabled(e.target.checked)}
                className="h-4 w-4 accent-secondary"
              />
              <span>Aktifkan login SSO GitHub OAuth untuk akun ini</span>
            </label>
          </div>

          {feedbackGithubSso ? (
            <p
              role="status"
              className={`text-xs font-medium ${
                feedbackGithubSso.type === "success"
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-red-600 dark:text-red-400"
              }`}
            >
              {feedbackGithubSso.text}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={busyGithubSso}
              onClick={() => void handleResetGithubSso()}
              className="rounded-[10px] border border-outline-variant bg-surface-card px-3.5 py-2 text-xs font-semibold text-on-surface-variant hover:border-red-500/60 hover:text-red-600 disabled:opacity-50"
            >
              Reset GitHub SSO
            </button>
            <button
              type="submit"
              disabled={busyGithubSso}
              className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:opacity-90 disabled:opacity-50"
            >
              {busyGithubSso ? "Menyimpan..." : "Simpan GitHub OAuth SSO"}
            </button>
          </div>
        </form>
      </Card>

      {/* 3. UBAH KATA SANDI */}
      <Card>
        <h2 className="font-heading text-lg font-semibold text-primary">
          Ubah Kata Sandi
        </h2>
        <p className="mt-1 text-xs text-on-surface-variant">
          Minimal 6 karakter (disarankan kombinasi huruf besar/kecil, angka, dan
          simbol). Mengubah kata sandi akan memutus sesi perangkat lain secara
          otomatis.
        </p>

        <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1">
              <label
                htmlFor="current-password"
                className="block text-xs font-semibold text-on-surface"
              >
                Kata Sandi Saat Ini
              </label>
              <input
                id="current-password"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="new-password"
                className="block text-xs font-semibold text-on-surface"
              >
                Kata Sandi Baru (min 6)
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  type={showNewPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 karakter"
                  className="w-full rounded-[10px] border border-outline-variant bg-surface-low py-2 pl-3 pr-9 text-sm text-on-surface focus:border-secondary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  title={
                    showNewPassword
                      ? "Sembunyikan kata sandi"
                      : "Lihat kata sandi"
                  }
                  aria-label={
                    showNewPassword
                      ? "Sembunyikan kata sandi"
                      : "Lihat kata sandi"
                  }
                  className="absolute inset-y-0 right-0 flex items-center px-2.5 text-on-surface-variant hover:text-primary"
                >
                  {showNewPassword ? (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-4 w-4 fill-none stroke-current"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                      <line x1="2" x2="22" y1="2" y2="22" />
                    </svg>
                  ) : (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-4 w-4 fill-none stroke-current"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="confirm-password"
                className="block text-xs font-semibold text-on-surface"
              >
                Konfirmasi Kata Sandi Baru
              </label>
              <input
                id="confirm-password"
                type={showNewPassword ? "text" : "password"}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi baru"
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm text-on-surface focus:border-secondary focus:outline-none"
              />
            </div>
          </div>

          {newPassword.length > 0 ? (
            <div className="space-y-2 rounded-[12px] border border-outline-variant/70 bg-surface-low/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-on-surface-variant">
                  Kekuatan Kata Sandi:
                </span>
                <span
                  className={`font-code text-[11px] font-bold ${
                    newPasswordStrength.level === "too_short" ||
                    newPasswordStrength.level === "weak"
                      ? "text-red-600 dark:text-red-400"
                      : newPasswordStrength.level === "medium"
                        ? "text-amber-600 dark:text-amber-400"
                        : newPasswordStrength.level === "strong"
                          ? "text-blue-600 dark:text-blue-400"
                          : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {newPasswordStrength.label}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((step) => {
                  const active = newPasswordStrength.score >= step;
                  const barColor =
                    newPasswordStrength.level === "too_short" ||
                    newPasswordStrength.level === "weak"
                      ? "bg-red-500"
                      : newPasswordStrength.level === "medium"
                        ? "bg-amber-500"
                        : newPasswordStrength.level === "strong"
                          ? "bg-blue-500"
                          : "bg-emerald-500";
                  return (
                    <span
                      key={step}
                      className={`h-1.5 rounded-full transition-colors ${
                        active ? barColor : "bg-outline-variant/50"
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                <span
                  className={
                    newPasswordStrength.checks.minLength
                      ? "font-medium text-emerald-700 dark:text-emerald-400"
                      : "text-on-surface-variant"
                  }
                >
                  {newPasswordStrength.checks.minLength ? "✓" : "○"} Min. 6
                  karakter
                </span>
                <span
                  className={
                    newPasswordStrength.checks.hasMixedCase
                      ? "font-medium text-emerald-700 dark:text-emerald-400"
                      : "text-on-surface-variant"
                  }
                >
                  {newPasswordStrength.checks.hasMixedCase ? "✓" : "○"} Huruf
                  besar &amp; kecil
                </span>
                <span
                  className={
                    newPasswordStrength.checks.hasNumber
                      ? "font-medium text-emerald-700 dark:text-emerald-400"
                      : "text-on-surface-variant"
                  }
                >
                  {newPasswordStrength.checks.hasNumber ? "✓" : "○"} Angka (0-9)
                </span>
                <span
                  className={
                    newPasswordStrength.checks.hasSymbolOrLong
                      ? "font-medium text-emerald-700 dark:text-emerald-400"
                      : "text-on-surface-variant"
                  }
                >
                  {newPasswordStrength.checks.hasSymbolOrLong ? "✓" : "○"}{" "}
                  Simbol / ≥10 karakter
                </span>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            {passwordFeedback ? (
              <p
                role="status"
                className={`text-xs font-medium ${
                  passwordFeedback.type === "success"
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {passwordFeedback.text}
              </p>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={passwordSaving}
              className="rounded-[12px] bg-secondary px-4 py-2.5 text-sm font-semibold text-on-secondary transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {passwordSaving ? "Memperbarui..." : "Perbarui Kata Sandi"}
            </button>
          </div>
        </form>
      </Card>

      {/* 4. KEBIJAKAN SESI LOGIN (1 AKUN AKTIF vs MULTI-PERANGKAT) + DAFTAR SESI AKTIF */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-semibold text-primary">
              Kebijakan &amp; Sesi Login Aktif
            </h2>
            <p className="text-xs text-on-surface-variant">
              Atur apakah akun ini hanya boleh login di 1 perangkat aktif saja
              atau boleh bersamaan di beberapa perangkat.
            </p>
          </div>
          <button
            type="button"
            disabled={sessionBusy || sessions.length <= 1}
            onClick={() => handleRevokeSessions("others")}
            className="rounded-[12px] border border-outline-variant bg-surface-card px-3.5 py-2 text-xs font-semibold text-on-surface transition-colors hover:border-red-500/60 hover:text-red-600 disabled:opacity-40"
          >
            Keluar dari Perangkat Lain
          </button>
        </div>

        {/* Pilihan Kebijakan Sesi Login */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={policyBusy}
            onClick={() => void handleChangeSessionPolicy(true)}
            className={`rounded-[14px] border p-4 text-left transition-colors ${
              singleSessionOnly
                ? "border-secondary bg-primary-container/50"
                : "border-outline-variant bg-surface-low hover:border-secondary/60"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-primary">
                Hanya 1 Sesi Aktif (Single Session)
              </p>
              <span
                className={`h-4 w-4 rounded-full border-2 ${
                  singleSessionOnly
                    ? "border-secondary bg-secondary"
                    : "border-outline-variant"
                }`}
              />
            </div>
            <p className="mt-1 text-xs text-on-surface-variant">
              Saat login dari perangkat baru, sesi di perangkat sebelumnya
              otomatis dikeluarkan demi keamanan ekstra.
            </p>
          </button>

          <button
            type="button"
            disabled={policyBusy}
            onClick={() => void handleChangeSessionPolicy(false)}
            className={`rounded-[14px] border p-4 text-left transition-colors ${
              !singleSessionOnly
                ? "border-secondary bg-primary-container/50"
                : "border-outline-variant bg-surface-low hover:border-secondary/60"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-primary">
                Boleh Lebih dari 1 Perangkat (Multi-Session)
              </p>
              <span
                className={`h-4 w-4 rounded-full border-2 ${
                  !singleSessionOnly
                    ? "border-secondary bg-secondary"
                    : "border-outline-variant"
                }`}
              />
            </div>
            <p className="mt-1 text-xs text-on-surface-variant">
              Akun dapat tetap login secara bersamaan di laptop, komputer, dan
              HP tanpa saling mengeluarkan.
            </p>
          </button>
        </div>

        {sessionFeedback ? (
          <p role="status" className="text-xs font-medium text-secondary">
            {sessionFeedback}
          </p>
        ) : null}

        <div className="space-y-2.5 border-t border-outline-variant/60 pt-4">
          <p className="text-xs font-semibold text-on-surface">
            Perangkat Login Aktif ({sessions.length})
          </p>
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-outline-variant/70 bg-surface-low px-4 py-3"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="truncate text-sm font-semibold text-on-surface">
                  {s.userAgent || "Perangkat Tidak Dikenal"}
                </p>
                <p className="font-code text-xs text-on-surface-variant">
                  IP {s.ipAddress || "-"} · Masuk{" "}
                  {new Date(s.createdAt).toLocaleString("id-ID")}
                </p>
              </div>
              {s.isCurrent ? (
                <span className="rounded-full bg-[var(--status-release-bg)] px-3 py-1 text-xs font-semibold text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300">
                  Perangkat ini
                </span>
              ) : (
                <button
                  type="button"
                  disabled={sessionBusy}
                  onClick={() => handleRevokeSessions("single", s.id)}
                  className="rounded-[10px] border border-outline-variant bg-surface-card px-3 py-1.5 text-xs font-semibold text-on-surface hover:border-red-500/60 hover:text-red-600 disabled:opacity-40"
                >
                  Putus Sesi
                </button>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
