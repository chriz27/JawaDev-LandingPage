export function SpinnerIcon({
  className = "h-3.5 w-3.5",
}: {
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className={`shrink-0 animate-spin ${className}`}
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="3"
        className="opacity-25"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ButtonLoadingContent({
  label = "Memproses...",
  spinnerClassName = "h-3.5 w-3.5",
}: {
  label?: string;
  spinnerClassName?: string;
}) {
  return (
    <span className="inline-flex items-center justify-center gap-1.5">
      <SpinnerIcon className={spinnerClassName} />
      <span>{label}</span>
    </span>
  );
}
