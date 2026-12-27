import type { ReactNode } from "react";

/** Estado vazio dentro de um GlassCard: ícone opcional, frase e ação opcional. */
export function GlassEmpty({ icon, text, action }: { icon?: ReactNode; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 px-6 py-10">
      {icon && <div aria-hidden className="mb-2 grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.07] text-white/60 ring-1 ring-white/10">{icon}</div>}
      <p className="text-center text-sm text-white/70">{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
