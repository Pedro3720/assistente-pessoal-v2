"use client";

import { useEffect } from "react";
import { HeroAction, GlassCard } from "@/components/immersive";
import { errorText } from "@/lib/errors";

/** Falha inesperada numa tela: o menu continua, com o motivo e um jeito de tentar de novo. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <GlassCard body="padded">
      <div role="alert" className="flex flex-col items-center gap-3 py-8 text-center">
        <h1 className="font-display text-xl font-bold">Esta tela não abriu</h1>
        <p className="max-w-sm text-sm text-white/70">{errorText(error, "Aconteceu um erro inesperado. Seus dados continuam salvos.")}</p>
        <HeroAction variant="solid" keepLabel onClick={reset}>Tentar de novo</HeroAction>
      </div>
    </GlassCard>
  );
}
