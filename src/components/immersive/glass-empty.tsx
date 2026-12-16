import type { ReactNode } from "react";
import { EmptyState } from "@/components/effects/empty-state";

/**
 * Estado vazio dentro de um GlassCard: animação (se existir o arquivo) ou ícone, frase e ação opcional.
 * Sem `lottie`, o player não carrega (nada de buscar o wasm do dotLottie).
 */
export function GlassEmpty({ lottie, icon, text, action }: { lottie?: string; icon?: ReactNode; text: string; action?: ReactNode }) {
  const body = (
    <>
      <p className="text-center text-sm text-white/70">{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </>
  );
  if (lottie) return <EmptyState lottie={lottie} className="px-6 py-10">{body}</EmptyState>;
  return (
    <div className="flex flex-col items-center justify-center gap-1 px-6 py-10">
      {icon && <div aria-hidden className="mb-2 grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.07] text-white/60 ring-1 ring-white/10">{icon}</div>}
      {body}
    </div>
  );
}
