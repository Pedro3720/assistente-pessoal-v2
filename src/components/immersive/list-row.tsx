"use client";

import type { ReactNode } from "react";
import { Link } from "next-view-transitions";
import { cn } from "@/lib/utils";

/** Classe da linha (sem vidro próprio), para linhas que precisam de wrapper próprio (ex.: arrastar). */
export const ROW = "flex items-center gap-3 rounded-2xl px-2 py-2.5 text-white transition-colors hover:bg-white/10";

export function ListRow({
  leading,
  title,
  meta,
  trailing,
  trailingInteractive = true,
  onClick,
  href,
  className,
}: {
  leading?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  trailingInteractive?: boolean;
  onClick?: () => void;
  href?: string;
  className?: string;
}) {
  const inner = (
    <>
      {leading}
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{title}</div>
        {meta && <div className="mt-0.5 text-xs text-white/60">{meta}</div>}
      </div>
      {trailing && (
        <div className="flex shrink-0 items-center gap-1" onClick={trailingInteractive ? (e) => e.stopPropagation() : undefined}>
          {trailing}
        </div>
      )}
    </>
  );
  if (href) {
    return (
      <Link href={href} className={cn(ROW, className)}>
        {inner}
      </Link>
    );
  }
  if (onClick) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        }}
        className={cn(ROW, "cursor-pointer", className)}
      >
        {inner}
      </div>
    );
  }
  return <div className={cn(ROW, "hover:bg-transparent", className)}>{inner}</div>;
}
