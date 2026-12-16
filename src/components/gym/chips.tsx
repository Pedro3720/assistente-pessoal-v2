"use client";

import { useEffect, useMemo, useRef } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { figureRig, figureSvg, type FigureInput } from "@/lib/gym/figure/render";

/** Grade de opções em pílula (escolha única ou várias). */
export function Chips<T extends string>({
  options,
  labels,
  selected,
  onToggle,
  multi = false,
}: {
  options: T[];
  labels: Record<T, string>;
  selected: T[];
  onToggle: (value: T) => void;
  multi?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2" role={multi ? "group" : "radiogroup"}>
      {options.map((o) => {
        const on = selected.includes(o);
        return (
          <button
            key={o}
            type="button"
            role={multi ? "checkbox" : "radio"}
            aria-checked={on}
            onClick={() => onToggle(o)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors",
              on ? "border-white bg-white font-semibold text-[#0B1220]" : "border-white/15 bg-white/10 text-white hover:bg-white/20"
            )}
          >
            {on && multi && <Check className="h-3.5 w-3.5" />}
            {labels[o]}
          </button>
        );
      })}
    </div>
  );
}

/** Bolinha do exercício: inicial do grupo muscular numa cor por região. */
/** Bonequinho fazendo o exercício, com o músculo principal pintado na cor da região. */
const CYCLE_MS = 2400;
const ease = (x: number) => 0.5 - Math.cos(Math.PI * x) / 2;
/** Ciclo do movimento: sobe até o pico, segura um pouco e volta devagar. */
const phase = (p: number) => (p < 0.45 ? ease(p / 0.45) : p < 0.6 ? 1 : ease(1 - (p - 0.6) / 0.4));

/** Boneco fazendo o exercício em loop. Começa no pico (igual ao servidor) e respeita "reduzir movimento". */
function AnimatedFigure({ exercise, className }: { exercise: FigureInput; className: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const rig = useMemo(() => figureRig(exercise), [exercise]);
  const peak = useMemo(() => figureSvg(exercise), [exercise]);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let start = 0;
    let last = -1;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      if (!start) start = now - CYCLE_MS * 0.5;
      const t = Math.round(phase(((now - start) % CYCLE_MS) / CYCLE_MS) * 60) / 60;
      if (t !== last) {
        last = t;
        el.innerHTML = rig(t);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.innerHTML = peak;
    };
  }, [rig, peak]);
  return <span ref={ref} aria-hidden className={className} dangerouslySetInnerHTML={{ __html: peak }} />;
}

export function ExerciseAvatar({
  exercise,
  size = "md",
  animate = false,
}: {
  exercise: FigureInput | null | undefined;
  size?: "sm" | "md" | "lg";
  animate?: boolean;
}) {
  const className = cn(
    "block shrink-0 overflow-hidden bg-white/[0.07] ring-1 ring-white/10 [&>svg]:h-full [&>svg]:w-full",
    size === "sm" ? "h-9 w-9 rounded-xl" : size === "lg" ? "h-28 w-28 rounded-3xl" : "h-14 w-14 rounded-[20px]"
  );
  if (exercise && animate) return <AnimatedFigure exercise={exercise} className={className} />;
  // Nas listas o boneco enquadra só o corpo e fica maior; o grande (página do exercício) mostra o quadro inteiro.
  return <span aria-hidden className={className} dangerouslySetInnerHTML={{ __html: exercise ? figureSvg(exercise, size !== "lg") : "" }} />;
}
