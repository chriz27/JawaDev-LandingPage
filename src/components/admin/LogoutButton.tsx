"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ButtonLoadingContent } from "@/components/ui/SpinnerIcon";

export function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
    } finally {
      router.push("/meadmin");
      router.refresh();
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      aria-busy={loading || undefined}
      className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-outline-variant bg-surface-card px-3 py-2 text-xs font-semibold text-on-surface transition-colors hover:border-red-500/60 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-60"
    >
      {loading ? <ButtonLoadingContent label="Memproses..." /> : "Keluar Sesi"}
    </button>
  );
}
