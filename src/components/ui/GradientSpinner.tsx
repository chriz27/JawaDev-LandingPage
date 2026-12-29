import { useId } from "react";

interface GradientSpinnerProps {
  size?: "sm" | "md" | "lg";
  label?: string;
}

const SIZE_MAP = {
  sm: { box: "h-7 w-7", ring: 3 },
  md: { box: "h-11 w-11", ring: 3.5 },
  lg: { box: "h-28 w-28", ring: 3.5 },
};

export function GradientSpinner({
  size = "md",
  label,
}: GradientSpinnerProps) {
  const { box, ring } = SIZE_MAP[size];
  const gradId = useId();

  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex flex-col items-center justify-center gap-3"
    >
      <div className={`relative ${box}`}>
        {/* Soft ambient gradient glow */}
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#0A1F44] via-[#1D63ED] to-[#0F766E] opacity-25 blur-[6px]"
        />
        {/* Gradient SVG Ring Spinner */}
        <svg
          viewBox="0 0 48 48"
          className={`relative ${box} animate-spin`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={gradId}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#1D63ED" />
              <stop offset="50%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0F766E" />
            </linearGradient>
          </defs>
          {/* Background track */}
          <circle
            cx="24"
            cy="24"
            r="19"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth={ring}
          />
          {/* Animated gradient arc */}
          <circle
            cx="24"
            cy="24"
            r="19"
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={ring}
            strokeLinecap="round"
            strokeDasharray="82 40"
          />
        </svg>
      </div>

      {label ? (
        <span className="font-code text-xs font-medium text-on-surface-variant">
          {label}
        </span>
      ) : (
        <span className="sr-only">Memuat...</span>
      )}
    </div>
  );
}
