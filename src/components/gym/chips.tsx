"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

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
const REGION_TONE: Record<string, string> = {
  chest: "bg-rose-400/25 text-rose-100",
  lats: "bg-sky-400/25 text-sky-100",
  traps: "bg-sky-400/25 text-sky-100",
  lower_back: "bg-sky-400/25 text-sky-100",
  shoulders: "bg-amber-400/25 text-amber-100",
  biceps: "bg-violet-400/25 text-violet-100",
  triceps: "bg-violet-400/25 text-violet-100",
  forearms: "bg-violet-400/25 text-violet-100",
  abs: "bg-teal-400/25 text-teal-100",
  quads: "bg-emerald-400/25 text-emerald-100",
  hamstrings: "bg-emerald-400/25 text-emerald-100",
  glutes: "bg-emerald-400/25 text-emerald-100",
  calves: "bg-emerald-400/25 text-emerald-100",
  adductors: "bg-emerald-400/25 text-emerald-100",
  abductors: "bg-emerald-400/25 text-emerald-100",
};

export function ExerciseAvatar({ name, muscle, size = "md" }: { name: string; muscle: string; size?: "sm" | "md" }) {
  const initials = name
    .replace(/\(.*\)/, "")
    .split(" ")
    .filter((w) => w.length > 2)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-display font-bold",
        size === "sm" ? "h-8 w-8 text-[11px]" : "h-10 w-10 text-xs",
        REGION_TONE[muscle] ?? "bg-white/12 text-white"
      )}
    >
      {initials || "?"}
    </span>
  );
}
