import {
  PROJECT_STATUS_TOKENS,
  type ProjectLifecycleStatus,
} from "@/lib/design-tokens";

interface StatusBadgeProps {
  status: ProjectLifecycleStatus;
  className?: string;
}

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const token = PROJECT_STATUS_TOKENS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide ${token.badgeClass} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${token.dotClass}`}
      />
      {token.label}
    </span>
  );
}
