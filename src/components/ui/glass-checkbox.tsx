"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Caixa de marcar de vidro (Onda 27). O <input type="checkbox"> real fica invisível por cima
 * da caixa: guarda o clique, o foco, o espaço e o leitor de tela.
 */
export function GlassCheckbox({
  checked,
  onChange,
  disabled = false,
  "aria-label": ariaLabel,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  "aria-label"?: string;
  className?: string;
}) {
  return (
    <span className={cn("relative inline-flex h-[18px] w-[18px] shrink-0", className)}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      />
      <span
        aria-hidden
        className={cn(
          "pointer-events-none grid h-full w-full place-items-center rounded-md border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-white/40 peer-disabled:opacity-50",
          checked ? "border-white bg-white text-[#0B1220]" : "border-white/30 bg-white/10"
        )}
      >
        {checked && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
    </span>
  );
}
