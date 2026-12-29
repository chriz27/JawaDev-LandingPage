"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Card } from "@/components/ui/Card";
import { evaluatePasswordStrength } from "@/lib/cms/admin-users";

interface AdminUserRow {
  id: string;
  name: string;
  username: string;
  email: string;
  isActive: boolean;
  roleSlug: string;
  roleName: string;
  lastLoginAt: string | null;
  hasSso: boolean;
  has2fa: boolean;
}

interface AdminUsersManagerProps {
  currentAdminId: string;
  initialUsers: AdminUserRow[];
}

export function AdminUsersManager({
  currentAdminId,
  initialUsers,
}: AdminUsersManagerProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [roleSlug, setRoleSlug] = useState<
    "superadmin" | "admin" | "moderator" | "editor"
  >("admin");
  const passwordStrength = evaluatePasswordStrength(password);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [resetPassTarget, setResetPassTarget] = useState<AdminUserRow | null>(
    null
  );
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const resetPasswordStrength = evaluatePasswordStrength(resetNewPassword);

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, email, password, roleSlug }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal membuat akun admin.",
        });
      } else {
        setName("");
        setUsername("");
        setEmail("");
        setPassword("");
        setFeedback({
          type: "success",
          text: "Akun admin baru berhasil dibuat.",
        });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdate(
    id: string,
    payload: {
      roleSlug?: string;
      isActive?: boolean;
      action?: "reset_password" | "reset_sso" | "reset_2fa";
      newPassword?: string;
    },
    successMessage = "Perubahan akun admin berhasil disimpan."
  ): Promise<boolean> {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal memperbarui akun admin.",
        });
        return false;
      } else {
        setFeedback({
          type: "success",
          text: data.message ?? successMessage,
        });
        router.refresh();
        return true;
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitResetPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!resetPassTarget) return;
    const ok = await handleUpdate(
      resetPassTarget.id,
      { action: "reset_password", newPassword: resetNewPassword },
      `Kata sandi @${resetPassTarget.username} berhasil direset.`
    );
    if (ok) {
      setResetPassTarget(null);
      setResetNewPassword("");
      setShowResetPassword(false);
    }
  }

  async function handleResetSso(user: AdminUserRow) {
    if (
      !window.confirm(
        `Reset seluruh tautan SSO (Google & GitHub) untuk akun @${user.username}?`
      )
    ) {
      return;
    }
    await handleUpdate(
      user.id,
      { action: "reset_sso" },
      `SSO @${user.username} berhasil direset.`
    );
  }

  async function handleReset2fa(user: AdminUserRow) {
    if (
      !window.confirm(
        `Reset dan nonaktifkan autentikasi 2FA (TOTP & kode cadangan) untuk akun @${user.username}?`
      )
    ) {
      return;
    }
    await handleUpdate(
      user.id,
      { action: "reset_2fa" },
      `2FA @${user.username} berhasil direset.`
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Card className="space-y-4">
        <h2 className="font-heading text-lg font-bold text-primary">
          Buat Akun Admin Baru
        </h2>
        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 sm:items-end"
        >
          <div className="space-y-1">
            <label className="block text-xs font-semibold">Nama Lengkap</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold">Username</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase())}
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 font-code text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold">
              Kata Sandi (min 6)
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 6 karakter"
                className="w-full rounded-[10px] border border-outline-variant bg-surface-low py-2 pl-3 pr-9 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                title={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                className="absolute inset-y-0 right-0 flex items-center px-2.5 text-on-surface-variant hover:text-primary"
              >
                {showPassword ? (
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
            <label className="block text-xs font-semibold">Peran</label>
            <select
              value={roleSlug}
              onChange={(e) =>
                setRoleSlug(
                  e.target.value as
                    | "superadmin"
                    | "admin"
                    | "moderator"
                    | "editor"
                )
              }
              className="w-full rounded-[10px] border border-outline-variant bg-surface-low px-3 py-2 text-sm"
            >
              <option value="superadmin">Superadmin</option>
              <option value="admin">Admin</option>
              <option value="moderator">Moderator</option>
              <option value="editor">Editor Konten</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-[10px] bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:opacity-90 disabled:opacity-50"
          >
            + Tambah
          </button>

          {password.length > 0 ? (
            <div className="space-y-2 rounded-[12px] border border-outline-variant/70 bg-surface-low/70 p-3 sm:col-span-2 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-on-surface-variant">
                  Kekuatan Kata Sandi:
                </span>
                <span
                  className={`font-code text-[11px] font-bold ${
                    passwordStrength.level === "too_short" ||
                    passwordStrength.level === "weak"
                      ? "text-red-600 dark:text-red-400"
                      : passwordStrength.level === "medium"
                        ? "text-amber-600 dark:text-amber-400"
                        : passwordStrength.level === "strong"
                          ? "text-blue-600 dark:text-blue-400"
                          : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {passwordStrength.label}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((step) => {
                  const active = passwordStrength.score >= step;
                  const barColor =
                    passwordStrength.level === "too_short" ||
                    passwordStrength.level === "weak"
                      ? "bg-red-500"
                      : passwordStrength.level === "medium"
                        ? "bg-amber-500"
                        : passwordStrength.level === "strong"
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
                    passwordStrength.checks.minLength
                      ? "font-medium text-emerald-700 dark:text-emerald-400"
                      : "text-on-surface-variant"
                  }
                >
                  {passwordStrength.checks.minLength ? "✓" : "○"} Min. 6 karakter
                </span>
                <span
                  className={
                    passwordStrength.checks.hasMixedCase
                      ? "font-medium text-emerald-700 dark:text-emerald-400"
                      : "text-on-surface-variant"
                  }
                >
                  {passwordStrength.checks.hasMixedCase ? "✓" : "○"} Huruf besar
                  &amp; kecil
                </span>
                <span
                  className={
                    passwordStrength.checks.hasNumber
                      ? "font-medium text-emerald-700 dark:text-emerald-400"
                      : "text-on-surface-variant"
                  }
                >
                  {passwordStrength.checks.hasNumber ? "✓" : "○"} Angka (0-9)
                </span>
                <span
                  className={
                    passwordStrength.checks.hasSymbolOrLong
                      ? "font-medium text-emerald-700 dark:text-emerald-400"
                      : "text-on-surface-variant"
                  }
                >
                  {passwordStrength.checks.hasSymbolOrLong ? "✓" : "○"} Simbol /
                  ≥10 karakter
                </span>
              </div>
            </div>
          ) : null}
        </form>

        {feedback ? (
          <p
            role="status"
            className={`text-xs font-medium ${
              feedback.type === "success"
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {feedback.text}
          </p>
        ) : null}
      </Card>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-outline-variant/70 bg-surface-low text-xs uppercase text-on-surface-variant">
            <tr>
              <th className="px-4 py-3">Admin</th>
              <th className="px-4 py-3">Peran</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Login Terakhir</th>
              <th className="px-4 py-3">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/50">
            {initialUsers.map((u) => {
              const isSelf = u.id === currentAdminId;
              return (
                <tr key={u.id} className="hover:bg-surface-low/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-on-surface">
                      {u.name}{" "}
                      {isSelf ? (
                        <span className="font-code text-[11px] text-secondary">
                          (Anda)
                        </span>
                      ) : null}
                    </p>
                    <p className="font-code text-xs text-on-surface-variant">
                      @{u.username} · {u.email}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      disabled={busy || isSelf}
                      value={u.roleSlug}
                      onChange={(e) =>
                        handleUpdate(u.id, { roleSlug: e.target.value })
                      }
                      className="rounded-[8px] border border-outline-variant bg-surface-low px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
                    >
                      <option value="superadmin">Superadmin</option>
                      <option value="admin">Admin</option>
                      <option value="moderator">Moderator</option>
                      <option value="editor">Editor Konten</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        u.isActive
                          ? "bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
                          : "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                      }`}
                    >
                      {u.isActive ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-code text-xs text-on-surface-variant">
                    {u.lastLoginAt
                      ? new Date(u.lastLoginAt).toLocaleString("id-ID")
                      : "Belum pernah"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {/* Tombol Ikon Aktif / Nonaktif */}
                      <button
                        type="button"
                        disabled={busy || isSelf}
                        onClick={() =>
                          void handleUpdate(
                            u.id,
                            { isActive: !u.isActive },
                            u.isActive
                              ? `Akun @${u.username} dinonaktifkan.`
                              : `Akun @${u.username} diaktifkan kembali.`
                          )
                        }
                        title={
                          isSelf
                            ? "Tidak dapat menonaktifkan akun sendiri"
                            : u.isActive
                              ? "Nonaktifkan Akun"
                              : "Aktifkan Akun"
                        }
                        aria-label={
                          u.isActive
                            ? `Nonaktifkan ${u.username}`
                            : `Aktifkan ${u.username}`
                        }
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-[8px] border transition-colors disabled:opacity-40 ${
                          u.isActive
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:border-red-500/60 hover:bg-red-500/10 hover:text-red-600 dark:text-emerald-300 dark:hover:text-red-400"
                            : "border-red-500/40 bg-red-500/10 text-red-600 hover:border-emerald-500/60 hover:bg-emerald-500/10 hover:text-emerald-700 dark:text-red-400 dark:hover:text-emerald-300"
                        }`}
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          className="h-4 w-4 fill-none stroke-current"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                          <line x1="12" y1="2" x2="12" y2="12" />
                        </svg>
                      </button>

                      {/* Tombol Ikon Reset Kata Sandi */}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setResetPassTarget(u);
                          setResetNewPassword("");
                          setShowResetPassword(false);
                        }}
                        title="Reset Kata Sandi"
                        aria-label={`Reset Kata Sandi ${u.username}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-outline-variant bg-surface-card text-on-surface-variant transition-colors hover:border-secondary hover:text-secondary disabled:opacity-40"
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          className="h-4 w-4 fill-none stroke-current"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <circle cx="7.5" cy="15.5" r="4.5" />
                          <path d="m21 2-9.6 9.6" />
                          <path d="m15.5 7.5 3 3L22 7l-3-3" />
                        </svg>
                      </button>

                      {/* Tombol Ikon Reset SSO (Google & GitHub) */}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleResetSso(u)}
                        title={
                          u.hasSso
                            ? "Reset SSO (Google / GitHub sedang aktif)"
                            : "Reset SSO (Google & GitHub)"
                        }
                        aria-label={`Reset SSO ${u.username}`}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-[8px] border transition-colors disabled:opacity-40 ${
                          u.hasSso
                            ? "border-blue-500/40 bg-blue-500/10 text-blue-700 hover:border-blue-500 dark:text-blue-300"
                            : "border-outline-variant bg-surface-card text-on-surface-variant hover:border-secondary hover:text-secondary"
                        }`}
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          className="h-4 w-4 fill-none stroke-current"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="m18.84 12.25 1.72-1.71h-.02a5.004 5.004 0 0 0-.12-7.07 5.006 5.006 0 0 0-6.95 0l-1.72 1.71" />
                          <path d="m5.17 11.75-1.71 1.71a5.004 5.004 0 0 0 .12 7.07 5.006 5.006 0 0 0 6.95 0l1.71-1.71" />
                          <line x1="8" y1="2" x2="8" y2="5" />
                          <line x1="2" y1="8" x2="5" y2="8" />
                          <line x1="16" y1="19" x2="16" y2="22" />
                          <line x1="19" y1="16" x2="22" y2="16" />
                        </svg>
                      </button>

                      {/* Tombol Ikon Reset 2FA */}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReset2fa(u)}
                        title={
                          u.has2fa
                            ? "Reset 2FA (TOTP sedang aktif)"
                            : "Reset 2FA (TOTP)"
                        }
                        aria-label={`Reset 2FA ${u.username}`}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-[8px] border transition-colors disabled:opacity-40 ${
                          u.has2fa
                            ? "border-amber-500/40 bg-amber-500/10 text-amber-700 hover:border-amber-500 dark:text-amber-300"
                            : "border-outline-variant bg-surface-card text-on-surface-variant hover:border-secondary hover:text-secondary"
                        }`}
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          className="h-4 w-4 fill-none stroke-current"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M19.69 14a6.9 6.9 0 0 0 .31-2V5l-8-3-3.16 1.18" />
                          <path d="M4.73 4.73 4 5v7c0 6 8 10 8 10a20.29 20.29 0 0 0 5.62-4.38" />
                          <line x1="2" y1="2" x2="22" y2="22" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {/* Modal Reset Kata Sandi Admin */}
      {resetPassTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-pass-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[18px] border border-outline-variant bg-surface-card p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="reset-pass-title"
                  className="font-heading text-base font-bold text-primary"
                >
                  Reset Kata Sandi
                </h3>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  Atur kata sandi baru untuk{" "}
                  <strong>{resetPassTarget.name}</strong> (
                  <span className="font-code">@{resetPassTarget.username}</span>
                  ).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetPassTarget(null)}
                aria-label="Tutup modal"
                className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-outline-variant text-xs text-on-surface-variant hover:text-primary"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleSubmitResetPassword}
              className="mt-4 space-y-3.5"
            >
              <div className="space-y-1">
                <label className="block text-xs font-semibold">
                  Kata Sandi Baru (min 6)
                </label>
                <div className="relative">
                  <input
                    type={showResetPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoFocus
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                    placeholder="Masukkan kata sandi baru..."
                    className="w-full rounded-[10px] border border-outline-variant bg-surface-low py-2 pl-3 pr-9 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((prev) => !prev)}
                    aria-label={
                      showResetPassword
                        ? "Sembunyikan kata sandi"
                        : "Lihat kata sandi"
                    }
                    className="absolute inset-y-0 right-0 flex items-center px-2.5 text-on-surface-variant hover:text-primary"
                  >
                    {showResetPassword ? (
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

              {resetNewPassword.length > 0 ? (
                <div className="space-y-2 rounded-[10px] border border-outline-variant/70 bg-surface-low/70 p-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-on-surface-variant">
                      Kekuatan:
                    </span>
                    <span
                      className={`font-code font-bold ${
                        resetPasswordStrength.level === "too_short" ||
                        resetPasswordStrength.level === "weak"
                          ? "text-red-600 dark:text-red-400"
                          : resetPasswordStrength.level === "medium"
                            ? "text-amber-600 dark:text-amber-400"
                            : resetPasswordStrength.level === "strong"
                              ? "text-blue-600 dark:text-blue-400"
                              : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {resetPasswordStrength.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((step) => {
                      const active = resetPasswordStrength.score >= step;
                      const barColor =
                        resetPasswordStrength.level === "too_short" ||
                        resetPasswordStrength.level === "weak"
                          ? "bg-red-500"
                          : resetPasswordStrength.level === "medium"
                            ? "bg-amber-500"
                            : resetPasswordStrength.level === "strong"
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
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetPassTarget(null)}
                  className="rounded-[10px] border border-outline-variant bg-surface-low px-3.5 py-2 text-xs font-semibold text-on-surface-variant hover:text-primary"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy || resetNewPassword.length < 6}
                  className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:opacity-90 disabled:opacity-50"
                >
                  {busy ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
