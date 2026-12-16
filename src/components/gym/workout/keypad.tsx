"use client";

import { ArrowRight, Check, ChevronDown, Delete, Minus, Plus } from "lucide-react";
import type { PadKey } from "@/lib/gym/keypad";
import { cn } from "@/lib/utils";

const KEY =
  "grid h-12 place-items-center rounded-xl bg-white/10 text-lg font-semibold text-white transition-colors active:bg-white/25 select-none";

/** Teclado numérico próprio do treino (celular). */
export function Keypad({
  decimals,
  onKey,
  onNext,
  onDone,
  onClose,
}: {
  decimals: boolean;
  onKey: (k: PadKey) => void;
  onNext: () => void;
  onDone: () => void;
  onClose: () => void;
}) {
  // onPointerDown + preventDefault: o toque não tira o foco nem rola a página
  const press = (fn: () => void) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      fn();
    },
  });
  return (
    <div className="grid grid-cols-4 gap-1.5 p-2">
      {(["1", "2", "3"] as PadKey[]).map((k) => (
        <button key={k} type="button" className={KEY} {...press(() => onKey(k))}>{k}</button>
      ))}
      <button type="button" aria-label="Fechar teclado" className={cn(KEY, "text-white/70")} {...press(onClose)}>
        <ChevronDown className="h-5 w-5" />
      </button>
      {(["4", "5", "6"] as PadKey[]).map((k) => (
        <button key={k} type="button" className={KEY} {...press(() => onKey(k))}>{k}</button>
      ))}
      <button type="button" aria-label="Mais um" className={KEY} {...press(() => onKey("+"))}>
        <Plus className="h-5 w-5" />
      </button>
      {(["7", "8", "9"] as PadKey[]).map((k) => (
        <button key={k} type="button" className={KEY} {...press(() => onKey(k))}>{k}</button>
      ))}
      <button type="button" aria-label="Menos um" className={KEY} {...press(() => onKey("-"))}>
        <Minus className="h-5 w-5" />
      </button>
      <button type="button" aria-label="Ponto" disabled={!decimals} className={cn(KEY, !decimals && "opacity-30")} {...press(() => decimals && onKey("."))}>
        ,
      </button>
      <button type="button" className={KEY} {...press(() => onKey("0"))}>0</button>
      <button type="button" aria-label="Apagar" className={KEY} {...press(() => onKey("back"))}>
        <Delete className="h-5 w-5" />
      </button>
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" aria-label="Próximo campo" className={cn(KEY, "h-12")} {...press(onNext)}>
          <ArrowRight className="h-5 w-5" />
        </button>
        <button type="button" aria-label="Marcar série" className={cn(KEY, "h-12 bg-emerald-500 text-white active:bg-emerald-400")} {...press(onDone)}>
          <Check className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
