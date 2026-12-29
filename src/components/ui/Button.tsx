import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLoadingContent } from "@/components/ui/SpinnerIcon";

type ButtonVariant = "primary" | "secondary" | "outline";

interface BaseProps {
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
}

interface ButtonAsLink extends BaseProps {
  href: string;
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
  const classes = `inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-sm font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:opacity-60 ${variantStyles[variant]} ${className}`;

  if ("href" in props && props.href !== undefined) {
    return (
      <Link href={props.href} className={classes}>
        {children}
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
