"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { figureSvg, type FigureInput } from "@/lib/gym/figure/render";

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
export function ExerciseAvatar({ exercise, size = "md" }: { exercise: FigureInput | null | undefined; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "block shrink-0 overflow-hidden bg-white/[0.07] ring-1 ring-white/10 [&>svg]:h-full [&>svg]:w-full",
        size === "sm" ? "h-9 w-9 rounded-xl" : size === "lg" ? "h-28 w-28 rounded-3xl" : "h-11 w-11 rounded-2xl"
      )}
      dangerouslySetInnerHTML={{ __html: exercise ? figureSvg(exercise) : "" }}
    />
  );
}
