"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import {
  PERMISSION_DEFINITIONS,
  type PermissionKey,
  type RoleSlug,
} from "@/lib/auth/permissions";

export interface RolePermissionEntry {
  slug: RoleSlug;
  name: string;
  description: string;
  permissionKeys: string[];
}

interface RolePermissionsMatrixProps {
  isSuperadmin: boolean;
  initialRoles: RolePermissionEntry[];
}

const GROUP_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  projects: "Kelola Proyek",
  articles: "Kelola Artikel",
  pages: "Kelola Halaman",
  settings: "Pengaturan Situs",
  admins: "Admin & Hak Akses",
  logs: "Log & Audit",
  system: "Sistem & Maintenance",
};

export function RolePermissionsMatrix({
  isSuperadmin,
  initialRoles,
}: RolePermissionsMatrixProps) {
  const router = useRouter();
  const [roleMap, setRoleMap] = useState<Record<string, string[]>>(() => {
    const out: Record<string, string[]> = {};
    for (const r of initialRoles) {
      out[r.slug] = [...r.permissionKeys];
    }
    return out;
  });
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Kelompokkan definisi izin berdasarkan modul
  const groupedPerms = PERMISSION_DEFINITIONS.reduce<
    Array<{ group: string; label: string; items: typeof PERMISSION_DEFINITIONS }>
  >((acc, perm) => {
    const existing = acc.find((g) => g.group === perm.group);
    if (existing) {
      existing.items.push(perm);
    } else {
      acc.push({
        group: perm.group,
        label: GROUP_LABELS[perm.group] ?? perm.group,
        items: [perm],
      });
    }
    return acc;
  }, []);

  function togglePermission(roleSlug: RoleSlug, key: PermissionKey) {
    if (!isSuperadmin || roleSlug === "superadmin") return;

    setRoleMap((prev) => {
      const current = prev[roleSlug] ?? [];
      const exists = current.includes(key);
      const next = exists
        ? current.filter((k) => k !== key)
        : [...current, key];
      return { ...prev, [roleSlug]: next };
    });
  }

  async function saveRole(roleSlug: RoleSlug, resetToDefault = false) {
    if (!isSuperadmin) return;
    setSavingSlug(roleSlug);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/roles/${roleSlug}/permissions`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          resetToDefault
            ? { resetToDefault: true }
            : { permissionKeys: roleMap[roleSlug] ?? [] }
        ),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        permissionKeys?: string[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "Gagal menyimpan hak akses peran.",
        });
      } else {
        if (data.permissionKeys) {
          setRoleMap((prev) => ({
            ...prev,
            [roleSlug]: data.permissionKeys!,
          }));
        }
        const roleMeta = initialRoles.find((r) => r.slug === roleSlug);
        setFeedback({
          type: "success",
          text: resetToDefault
            ? `Hak akses peran ${roleMeta?.name ?? roleSlug} berhasil direset ke standar.`
            : `Hak akses peran ${roleMeta?.name ?? roleSlug} berhasil disimpan.`,
        });
        router.refresh();
      }
    } finally {
      setSavingSlug(null);
    }
  }

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-bold text-primary">
            Pengaturan Hak Akses (RBAC)
          </h2>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            Atur izin fitur untuk peran <strong>Superadmin</strong>,{" "}
            <strong>Admin</strong>, <strong>Moderator</strong>, dan{" "}
            <strong>Editor Konten</strong>. Perubahan langsung berlaku di sisi
            server.
          </p>
        </div>
        <span className="rounded-full bg-primary-container px-3 py-1 font-code text-[11px] font-semibold text-secondary">
          {PERMISSION_DEFINITIONS.length} izin sistem
        </span>
      </div>

      {feedback ? (
        <div
          role="status"
          className={`rounded-[12px] border px-4 py-2.5 text-xs font-semibold ${
            feedback.type === "success"
              ? "border-emerald-500/40 bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300"
              : "border-red-500/40 bg-error-container text-on-error-container"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {/* Ringkasan & Tombol Simpan Per Peran */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {initialRoles.map((role) => {
          const isRoleSuperadmin = role.slug === "superadmin";
          const count = isRoleSuperadmin
            ? PERMISSION_DEFINITIONS.length
            : (roleMap[role.slug] ?? []).length;
          const isSaving = savingSlug === role.slug;
          return (
            <div
              key={role.slug}
              className="flex flex-col justify-between space-y-3 rounded-[14px] border border-outline-variant/80 bg-surface-low p-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-heading text-sm font-bold text-primary">
                    {role.name}
                  </p>
                  <span className="rounded-full bg-surface-card px-2.5 py-0.5 font-code text-[11px] font-semibold text-secondary">
                    {count}/{PERMISSION_DEFINITIONS.length}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-on-surface-variant">
                  {role.description}
                </p>
              </div>
              {isRoleSuperadmin ? (
                <div className="flex items-center justify-between gap-2 border-t border-outline-variant/60 pt-2.5 text-[11px]">
                  <span className="font-semibold text-[var(--status-release)]">
                    🔒 Permanen · Semua Aktif
                  </span>
                  <span className="font-code text-on-surface-variant">
                    Akses Penuh
                  </span>
                </div>
              ) : isSuperadmin ? (
                <div className="flex items-center justify-between gap-2 border-t border-outline-variant/60 pt-2.5">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void saveRole(role.slug, true)}
                    className="rounded-[8px] border border-outline-variant bg-surface-card px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant hover:border-secondary hover:text-secondary disabled:opacity-50"
                  >
                    Reset Default
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => void saveRole(role.slug, false)}
                    className="rounded-[8px] bg-primary px-3 py-1 text-[11px] font-semibold text-on-primary hover:opacity-90 disabled:opacity-50"
                  >
                    {isSaving ? "Menyimpan..." : `Simpan ${role.name}`}
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Matriks Checkbox Izin */}
      <div className="overflow-x-auto rounded-[14px] border border-outline-variant/80">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-outline-variant/70 bg-surface-low text-[11px] uppercase text-on-surface-variant">
            <tr>
              <th className="px-4 py-3">Modul &amp; Hak Akses</th>
              {initialRoles.map((role) => (
                <th key={role.slug} className="px-4 py-3 text-center">
                  {role.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/50">
            {groupedPerms.map((group) =>
              group.items.map((perm, idx) => (
                <tr key={perm.key} className="hover:bg-surface-low/50">
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {idx === 0 ? (
                        <span className="rounded bg-primary-container/70 px-1.5 py-0.5 font-code text-[10px] font-semibold text-secondary">
                          {group.label}
                        </span>
                      ) : null}
                      <span className="font-medium text-on-surface">
                        {perm.label}
                      </span>
                      <span className="font-code text-[10px] text-on-surface-variant">
                        ({perm.key})
                      </span>
                    </div>
                  </td>

                  {initialRoles.map((role) => {
                    const locked = role.slug === "superadmin";
                    const checked = locked
                      ? true
                      : (roleMap[role.slug] ?? []).includes(perm.key);
                    return (
                      <td key={role.slug} className="px-4 py-2.5 text-center">
                        <label className="inline-flex cursor-pointer items-center justify-center gap-1">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!isSuperadmin || locked}
                            onChange={() =>
                              togglePermission(role.slug, perm.key)
                            }
                            aria-label={`${perm.label} untuk ${role.name}`}
                            className="h-4 w-4 accent-secondary disabled:cursor-not-allowed disabled:opacity-60"
                          />
                          {locked ? (
                            <span
                              title="Seluruh izin Superadmin aktif permanen"
                              className="text-[10px] text-on-surface-variant"
                            >
                              🔒
                            </span>
                          ) : null}
                        </label>
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
