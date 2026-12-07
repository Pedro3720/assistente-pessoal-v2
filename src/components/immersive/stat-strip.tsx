import type { ReactNode } from "react";
import { Link } from "next-view-transitions";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/effects/reveal";
import { Pressable } from "@/components/effects/pressable";
import { AnimatedNumber } from "@/components/effects/animated-number";

/** Faixa de resumo do topo das áreas (mesmo bloco dos indicadores do Dashboard). */
export function StatStrip({ cols = 4, children }: { cols?: 3 | 4; children: ReactNode }) {
  return (
    <Reveal stagger y={0} className={cn("grid grid-cols-2 gap-3", cols === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4")}>
      {children}
    </Reveal>
  );
}

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  currency,
  tone = "text-white",
  href,
  onClick,
  active,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  hint?: string;
  currency?: boolean;
  tone?: string;
  href?: string;
  onClick?: () => void;
  active?: boolean;
}) {
  const cls = cn(
    "imm-glass flex h-full w-full flex-col gap-4 rounded-3xl p-4 text-left md:p-5",
    active && "ring-2 ring-white/70"
  );
  const body = (
    <>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/12">
        <Icon className="h-4 w-4 text-white" strokeWidth={1.8} />
      </span>
      <div className="min-w-0">
        {typeof value === "number" ? (
          <AnimatedNumber
            value={value}
            currency={currency}
            className={cn("block text-xl font-semibold leading-none tracking-tight md:text-2xl", tone)}
          />
        ) : (
          <span className={cn("block truncate text-base font-semibold leading-tight md:text-lg", tone)}>{value}</span>
        )}
        <p className="mt-1.5 text-xs text-white/65">{label}</p>
        {hint && <p className="mt-0.5 truncate text-xs text-white/50">{hint}</p>}
      </div>
    </>
  );
  return (
    <Pressable hoverScale={1}>
      {href ? (
        <Link href={href} className={cls}>{body}</Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} aria-pressed={active} className={cls}>{body}</button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </Pressable>
  );
}
