import Image from "next/image";

const LEGACY_DEFAULT_AVATAR = "/images/brand/arya-avatar.png";

export type UserAvatarSize = "sm" | "md" | "lg";

interface UserAvatarProps {
  src?: string | null;
  alt: string;
  size?: UserAvatarSize;
  className?: string;
}

const SIZE_CONFIG: Record<
  UserAvatarSize,
  { px: number; boxClass: string; iconClass: string }
> = {
  sm: { px: 36, boxClass: "h-9 w-9", iconClass: "h-5 w-5" },
  md: { px: 44, boxClass: "h-11 w-11", iconClass: "h-6 w-6" },
  lg: { px: 64, boxClass: "h-16 w-16", iconClass: "h-8 w-8" },
};

export function isCustomAvatarUrl(src?: string | null): src is string {
  const cleaned = src?.trim() ?? "";
  return Boolean(cleaned && cleaned !== LEGACY_DEFAULT_AVATAR);
}

export function UserAvatar({
  src,
  alt,
  size = "sm",
  className = "",
}: UserAvatarProps) {
  const cfg = SIZE_CONFIG[size];

  if (isCustomAvatarUrl(src)) {
    return (
      <Image
        src={src}
        alt={alt}
        width={cfg.px}
        height={cfg.px}
        className={`${cfg.boxClass} shrink-0 rounded-full border border-outline-variant object-cover ${className}`}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={alt}
      className={`${cfg.boxClass} inline-flex shrink-0 items-center justify-center rounded-full border border-outline-variant bg-primary-container/60 text-primary ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className={`${cfg.iconClass} fill-none stroke-current`}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="8" r="4" />
        <path d="M20 21a8 8 0 0 0-16 0" />
      </svg>
    </span>
  );
}
