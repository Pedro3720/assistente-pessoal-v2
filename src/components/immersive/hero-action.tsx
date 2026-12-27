import type { ReactNode } from "react";
import { Link } from "next-view-transitions";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = "tap-44 inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm transition-colors disabled:opacity-60";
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
  keepLabel = false,
}: {
  icon?: LucideIcon;
  children: ReactNode;
  variant?: "glass" | "solid";
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  className?: string;
  keepLabel?: boolean;
}) {
  // celular: ação de vidro com ícone vira botão redondo só com o ícone (o nome fica no aria-label/title)
  const iconOnly = variant === "glass" && Boolean(Icon) && !keepLabel;
  const label = typeof children === "string" ? children : undefined;
  const cls = cn(
    variant === "solid" ? HERO_SOLID : HERO_GLASS,
    iconOnly && "w-10 justify-center px-0 sm:w-auto sm:px-4",
    className
  );
  const inner = (
    <>
      {Icon && <Icon className="h-4 w-4" />}
      {iconOnly ? <span className="hidden sm:inline">{children}</span> : children}
    </>
  );
  const a11y = iconOnly ? { "aria-label": label, title: title ?? label } : { title };
  if (href?.startsWith("#")) {
    return (
      <a href={href} className={cls} {...a11y}>
        {inner}
      </a>
    );
  }
  if (href) {
    return (
      <Link href={href} className={cls} {...a11y}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cls} {...a11y}>
      {inner}
    </button>
  );
}
