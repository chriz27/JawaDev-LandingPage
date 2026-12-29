"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ButtonLoadingContent } from "@/components/ui/SpinnerIcon";

type ButtonVariant = "primary" | "secondary" | "outline";

interface BaseProps {
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
}

interface ButtonAsLink extends BaseProps {
  href: string;
  loadingText?: string;
}

interface ButtonAsButton extends BaseProps {
  href?: undefined;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  loading?: boolean;
  loadingText?: string;
  onClick?: () => void;
}

type ButtonProps = ButtonAsLink | ButtonAsButton;

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-on-primary hover:opacity-90 border border-transparent",
  secondary:
    "bg-secondary text-on-secondary hover:opacity-90 border border-transparent",
  outline:
    "bg-surface-card text-on-surface border border-outline-variant hover:border-secondary hover:text-secondary",
};

export function Button(props: ButtonProps) {
  const { variant = "primary", className = "", children } = props;
  const pathname = usePathname();
  const [navPending, setNavPending] = useState(false);

  useEffect(() => {
    setNavPending(false);
  }, [pathname]);

  useEffect(() => {
    if (!navPending) return;
    const timer = setTimeout(() => setNavPending(false), 5000);
    return () => clearTimeout(timer);
  }, [navPending]);

  const classes = `inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-sm font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:opacity-60 ${variantStyles[variant]} ${className}`;

  if ("href" in props && props.href !== undefined) {
    const href = props.href;
    const isExternal =
      href.startsWith("http://") ||
      href.startsWith("https://") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:");

    function handleLinkClick() {
      if (isExternal || href.startsWith("#")) return;
      try {
        const dest = new URL(href, window.location.href);
        if (
          dest.origin === window.location.origin &&
          (dest.pathname !== window.location.pathname ||
            dest.search !== window.location.search)
        ) {
          setNavPending(true);
        }
      } catch {
        // Abaikan jika URL tidak valid
      }
    }

    return (
      <Link
        href={href}
        data-self-loading="true"
        aria-busy={navPending || undefined}
        onClick={handleLinkClick}
        className={`${classes} ${navPending ? "pointer-events-none opacity-80" : ""}`}
      >
        {navPending ? (
          <ButtonLoadingContent label={props.loadingText ?? "Memproses..."} />
        ) : (
          children
        )}
      </Link>
    );
  }

  return (
    <button
      type={props.type ?? "button"}
      disabled={props.disabled || props.loading}
      aria-busy={props.loading || undefined}
      onClick={props.onClick}
      className={classes}
    >
      {props.loading ? (
        <ButtonLoadingContent label={props.loadingText ?? "Memproses..."} />
      ) : (
        children
      )}
    </button>
  );
}
