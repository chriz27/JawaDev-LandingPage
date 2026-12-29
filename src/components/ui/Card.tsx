import type { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = "" }: CardProps) {
  return (
    <div
      className={`rounded-[16px] border border-outline-variant/80 bg-surface-card p-6 transition-colors duration-150 ${className}`}
    >
      {children}
    </div>
  );
}
