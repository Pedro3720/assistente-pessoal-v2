import type { ReactNode } from "react";
import { EmptyState } from "@/components/effects/empty-state";

/** Estado vazio dentro de um GlassCard: animação (se existir o arquivo), frase e ação opcional. */
export function GlassEmpty({ lottie, text, action }: { lottie: string; text: string; action?: ReactNode }) {
  return (
    <EmptyState lottie={lottie} className="px-6 py-10">
      <p className="text-center text-sm text-white/70">{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </EmptyState>
  );
}
