export type ProjectLifecycleStatus = "rilis" | "progres" | "update" | "plan";

export interface StatusToken {
  key: ProjectLifecycleStatus;
  label: string;
  description: string;
  color: string;
  background: string;
  badgeClass: string;
  dotClass: string;
}

/**
 * Token status siklus hidup proyek — mengacu langsung pada jawadev_design_system.md.
 */
export const PROJECT_STATUS_TOKENS: Record<ProjectLifecycleStatus, StatusToken> = {
  rilis: {
    key: "rilis",
    label: "Rilis",
    description: "Siap dipakai",
    color: "#0F766E",
    background: "#CCFBF1",
    badgeClass:
      "bg-[var(--status-release-bg)] text-[var(--status-release)] dark:bg-teal-950/60 dark:text-teal-300",
    dotClass: "bg-[var(--status-release)] dark:bg-teal-300",
  },
  progres: {
    key: "progres",
    label: "Progres",
    description: "Sedang dibangun",
    color: "#B45309",
    background: "#FEF3C7",
    badgeClass:
      "bg-[var(--status-progress-bg)] text-[var(--status-progress)] dark:bg-amber-950/60 dark:text-amber-300",
    dotClass: "bg-[var(--status-progress)] dark:bg-amber-300",
  },
  update: {
    key: "update",
    label: "Update",
    description: "Pembaruan fitur aktif",
    color: "#1D4ED8",
    background: "#DBEAFE",
    badgeClass:
      "bg-[var(--status-update-bg)] text-[var(--status-update)] dark:bg-blue-950/60 dark:text-blue-300",
    dotClass: "bg-[var(--status-update)] dark:bg-blue-300",
  },
  plan: {
    key: "plan",
    label: "Plan",
    description: "Rencana eksplorasi berikutnya",
    color: "#334155",
    background: "#E2E8F0",
    badgeClass:
      "bg-[var(--status-plan-bg)] text-[var(--status-plan)] dark:bg-slate-800 dark:text-slate-300",
    dotClass: "bg-[var(--status-plan)] dark:bg-slate-300",
  },
};

export const BRAND_COLORS = {
  jawaNavy: "#0A1F44",
  aryaCobalt: "#1D63ED",
} as const;
