"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter } from "@/components/immersive";
import { setRestSeconds } from "@/lib/actions/gym";
import { formatClock } from "@/lib/gym/rest-timer";
import { cn } from "@/lib/utils";

const PRESETS = [30, 60, 90, 120, 150, 180, 240, 300];

/** Tempo padrão de descanso (vale para todos os exercícios e fica salvo na conta). */
export function RestSettingsSheet({
  value,
  onChange,
  onClose,
}: {
  value: number;
  onChange: (seconds: number) => void;
  onClose: () => void;
}) {
  const [secs, setSecs] = useState(value);
  const clamp = (n: number) => Math.min(900, Math.max(15, n));

  async function save() {
    onChange(secs);
    onClose();
    try {
      await setRestSeconds(secs);
    } catch {
      toast.error("Não deu para salvar o descanso na conta; vale só neste treino.");
    }
  }

  return (
    <GlassSheet
      title="Descanso entre séries"
      onClose={onClose}
      footer={<SheetFooter secondary={{ label: "Cancelar" }} primary={{ label: "Salvar", onClick: save }} />}
    >
      <div className="flex items-center justify-center gap-4 py-2">
        <button type="button" aria-label="Menos 15 segundos" onClick={() => setSecs((s) => clamp(s - 15))} className="grid h-11 w-11 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          <Minus className="h-5 w-5" />
        </button>
        <p className="w-28 text-center font-display text-4xl font-bold tabular-nums">{formatClock(secs)}</p>
        <button type="button" aria-label="Mais 15 segundos" onClick={() => setSecs((s) => clamp(s + 15))} className="grid h-11 w-11 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          <Plus className="h-5 w-5" />
        </button>
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setSecs(p)}
            className={cn(
              "h-9 rounded-full border px-3.5 text-sm tabular-nums transition-colors",
              secs === p ? "border-white bg-white font-semibold text-[#0B1220]" : "border-white/15 bg-white/10 text-white hover:bg-white/20"
            )}
          >
            {formatClock(p)}
          </button>
        ))}
      </div>
      <p className="mt-4 text-center text-xs text-white/55">O descanso começa sozinho ao marcar uma série.</p>
    </GlassSheet>
  );
}
