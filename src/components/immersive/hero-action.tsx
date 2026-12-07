import type { ReactNode } from "react";
import { Link } from "next-view-transitions";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm transition-colors disabled:opacity-60";
export const HERO_GLASS = cn(BASE, "border border-white/20 bg-white/10 font-medium text-white backdrop-blur-md hover:bg-white/20");
export const HERO_SOLID = cn(BASE, "bg-white font-semibold text-[#0B1220] hover:bg-white/90");

/** Pílula do topo: "glass" para ações secundárias, "solid" (branca) para a principal. */
export function HeroAction({
  icon: Icon,
  children,
  variant = "glass",
  href,
  onClick,
  disabled,
  title,
  className,
}: {
  icon?: LucideIcon;
  children: ReactNode;
  variant?: "glass" | "solid";
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  className?: string;
}) {
  const cls = cn(variant === "solid" ? HERO_SOLID : HERO_GLASS, className);
  const inner = (
    <>
      {Icon && <Icon className="h-4 w-4" />}
      {children}
    </>
  );
  if (href?.startsWith("#")) {
    return (
      <a href={href} className={cls} title={title}>
        {inner}
      </a>
    );
  }
  if (href) {
    return (
      <Link href={href} className={cls} title={title}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cls} title={title}>
      {inner}
    </button>
  );
}
