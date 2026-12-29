import Image from "next/image";
import Link from "next/link";

interface BrandLogoProps {
  href?: string;
  name?: string;
  logoUrl?: string;
  subtitle?: string;
}

export function BrandLogo({
  href = "/",
  name = "JawaDev",
  logoUrl = "/images/brand/jawadev-logo.png",
  subtitle = "open-source lab",
}: BrandLogoProps) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-2.5 rounded-[10px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-outline-variant bg-white p-1 shadow-xs transition-transform duration-150 group-hover:scale-105">
        <Image
          src={logoUrl || "/images/brand/jawadev-logo.png"}
          alt={`Logo ${name}`}
          width={28}
          height={28}
          className="h-7 w-auto max-w-full object-contain"
          priority
        />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="font-heading text-base font-bold tracking-tight text-primary">
          {name}
        </span>
        <span className="font-code text-[11px] font-medium text-on-surface-variant">
          {subtitle}
        </span>
      </span>
    </Link>
  );
}
