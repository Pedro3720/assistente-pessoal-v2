"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { GLASS_FIELD } from "@/components/immersive";
import { addDaysISO, formatDateBR, monthBounds, monthGrid, monthTitle, shiftMonth, todayISO } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { FloatingPanel } from "./floating-panel";

const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];
const NAV =
  "tap-44 grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white";
const LINK = "rounded-full px-3 py-1.5 text-xs font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white";
const STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

function ym(iso: string) {
  const [year, month] = iso.split("-").map(Number);
  return { year, month };
}

/** Seletor de data de vidro (Onda 27), no lugar do <input type="date">. Valor em "YYYY-MM-DD" ou "". */
export function DateField({
  value,
  onChange,
  placeholder = "Escolher data",
  clearable = false,
  disabled = false,
  className,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** mostra "Limpar" no painel (data opcional) */
  clearable?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => ym(value || todayISO()));
  const [focus, setFocus] = useState(value || todayISO());
  const today = todayISO();

  function openPanel() {
    const base = value || todayISO();
    setView(ym(base));
    setFocus(base);
    setOpen(true);
  }
  function close() {
    setOpen(false);
    btnRef.current?.focus();
  }
  function pick(iso: string) {
    onChange(iso);
    close();
  }
  function focusDay(iso: string) {
    requestAnimationFrame(() => gridRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${iso}"]`)?.focus());
  }
  function moveFocus(iso: string) {
    setFocus(iso);
    setView(ym(iso));
    focusDay(iso);
  }

  function navMonth(delta: number) {
    const t = shiftMonth(view.year, view.month, delta);
    const [, , d] = focus.split("-").map(Number);
    const last = Number(monthBounds(t.year, t.month).end.slice(8));
    setView(t);
    setFocus(`${t.year}-${String(t.month).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`);
  }

  // ao abrir, o foco vai para o dia escolhido (ou hoje), para o teclado já funcionar
  useEffect(() => {
    if (open) focusDay(focus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function onGridKey(e: React.KeyboardEvent) {
    const step = STEP[e.key];
    if (step !== undefined) {
      e.preventDefault();
      moveFocus(addDaysISO(focus, step));
      return;
    }
    if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const [y, m, d] = focus.split("-").map(Number);
      const t = shiftMonth(y, m, e.key === "PageUp" ? -1 : 1);
      const last = Number(monthBounds(t.year, t.month).end.slice(8));
      moveFocus(`${t.year}-${String(t.month).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`);
    }
  }

  const days = monthGrid(view.year, view.month);
  const prefix = `${view.year}-${String(view.month).padStart(2, "0")}`;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel ? `${ariaLabel}: ${value ? formatDateBR(value) : placeholder}` : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : openPanel())}
        className={cn(GLASS_FIELD, "flex items-center justify-between gap-2 text-left disabled:opacity-50", className)}
      >
        <span className={cn("num truncate", !value && "text-white/50")}>{value ? formatDateBR(value) : placeholder}</span>
        <CalendarDays className="h-4 w-4 shrink-0 text-white/60" />
      </button>

      <FloatingPanel open={open} anchorRef={btnRef} onClose={close} width={288} height={372} label="Escolher data">
        <div className="p-2">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-display text-sm font-bold text-white">{monthTitle(view.year, view.month)}</span>
            <div className="flex gap-1">
              <button type="button" aria-label="Mês anterior" onClick={() => navMonth(-1)} className={NAV}>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" aria-label="Próximo mês" onClick={() => navMonth(1)} className={NAV}>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-white/50">
            {WEEK.map((w, i) => (
              <span key={i} className="py-1">{w}</span>
            ))}
          </div>
          <div ref={gridRef} onKeyDown={onGridKey} className="grid grid-cols-7 gap-0.5">
            {days.map((iso) => {
              const selected = iso === value;
              return (
                <button
                  key={iso}
                  type="button"
                  data-iso={iso}
                  tabIndex={iso === focus ? 0 : -1}
                  aria-label={formatDateBR(iso)}
                  aria-pressed={selected}
                  onClick={() => pick(iso)}
                  className={cn(
                    "num mx-auto grid h-9 w-9 place-items-center rounded-full text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/60",
                    selected ? "bg-white font-semibold text-[#0B1220]" : "text-white hover:bg-white/10",
                    !selected && iso === today && "ring-1 ring-white/40",
                    !selected && !iso.startsWith(prefix) && "text-white/30"
                  )}
                >
                  {Number(iso.slice(8))}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2">
            {clearable ? (
              <button type="button" onClick={() => pick("")} className={LINK}>Limpar</button>
            ) : (
              <span />
            )}
            <button type="button" onClick={() => pick(today)} className={LINK}>Hoje</button>
          </div>
        </div>
      </FloatingPanel>
    </>
  );
}
