import type { ReactNode } from "react";

/** Topo das áreas no padrão do Dashboard: título grande, linha de estado e ações à direita. */
export function PageHero({
  title,
  status,
  eyebrow,
  actions,
}: {
  title: string;
  status?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 [text-shadow:0_2px_18px_rgb(0_0_0/0.35)]">
      <div className="min-w-0">
        {eyebrow && <p className="text-sm font-medium text-white/85 md:text-base">{eyebrow}</p>}
        <h1 className="text-5xl font-bold leading-none tracking-tighter text-white md:text-7xl">{title}</h1>
        {status && <p className="mt-2 text-lg font-medium text-white/90 md:text-xl">{status}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 [text-shadow:none]">{actions}</div>}
    </div>
  );
}
