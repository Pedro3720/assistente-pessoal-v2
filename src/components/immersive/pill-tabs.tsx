"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type Pill<T> = { value: T; label: string; count?: number; color?: string };

/** Filtros em pílula de vidro; a ativa fica branca. Rola para o lado no celular. */
export function PillTabs<T extends string | number | null>({
  items,
  value,
  onChange,
  label,
}: {
  items: Pill<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // No celular a fileira rola para o lado: traz a pílula ativa para a vista (só na horizontal).
  useEffect(() => {
    const box = ref.current;
    const active = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!box || !active || box.scrollWidth <= box.clientWidth) return;
    const left = active.offsetLeft - box.offsetLeft;
    if (left < box.scrollLeft || left + active.offsetWidth > box.scrollLeft + box.clientWidth) {
      box.scrollTo({ left: Math.max(0, left - 16) });
    }
  }, [value]);
  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] md:flex-wrap md:overflow-visible"
    >
      {items.map((it) => {
        const on = it.value === value;
        return (
          <button
            key={String(it.value)}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(it.value)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
              on
                ? "bg-white text-[#0B1220]"
                : "border border-white/15 bg-white/10 text-white/80 backdrop-blur-md hover:bg-white/20"
            )}
          >
            {it.color && <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: it.color }} />}
            {it.label}
            {it.count !== undefined && <span className="opacity-60">({it.count})</span>}
          </button>
        );
      })}
    </div>
  );
}
