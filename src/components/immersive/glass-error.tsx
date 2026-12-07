import type { ReactNode } from "react";
import { PageHero } from "./page-hero";

/** Erro de carregamento de uma área: topo normal e card de vidro com a mensagem em âmbar. */
export function GlassError({
  title,
  heading,
  message,
  children,
}: {
  title: string;
  heading: string;
  message: string;
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-5xl space-y-5 text-white md:space-y-6">
      <PageHero title={title} />
      <div className="imm-glass rounded-3xl p-6 text-sm">
        <p className="font-semibold text-amber-300">{heading}</p>
        <p className="mt-1 font-mono text-xs text-white/70">{message}</p>
        {children && <div className="mt-3 text-white/80">{children}</div>}
      </div>
    </div>
  );
}
