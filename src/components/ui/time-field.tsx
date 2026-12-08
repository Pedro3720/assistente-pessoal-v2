"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Clock } from "lucide-react";
import { GLASS_FIELD } from "@/components/immersive";
import { nowTimeSP, parseTime, slotIndex } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { FloatingPanel } from "./floating-panel";

const SLOTS = Array.from(
  { length: 96 },
  (_, i) => `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`
);

/**
 * Seletor de hora de vidro (Onda 27), no lugar do <input type="time">. Aceita digitar
 * ("1430" → "14:30", normalizado ao sair ou no Enter) e abre a lista de 15 em 15 minutos.
 * Valor em "HH:MM" ou "" (sem hora).
 */
export function TimeField({
  value,
  onChange,
  placeholder = "--:--",
  disabled = false,
  title,
  className,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  title?: string;
  className?: string;
  "aria-label"?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(value);
  const [edited, setEdited] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [navigated, setNavigated] = useState(false);
  const listId = useId();

  // acompanha o valor de fora (ex.: limpar a data da tarefa zera a hora)
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setText(value);
    setEdited(false);
    setNavigated(false);
  }

  function commit() {
    const v = parseTime(text);
    if (v === null) setText(value);
    else {
      setText(v);
      if (v !== value) onChange(v);
    }
    setEdited(false);
  }
  function choose(slot: string) {
    setText(slot);
    setEdited(false);
    if (slot !== value) onChange(slot);
    setOpen(false);
  }
  function openList() {
    if (disabled || open) return;
    setActive(slotIndex(value || nowTimeSP()));
    setNavigated(false);
    setOpen(true);
  }
  function scrollToIndex(i: number, center: boolean) {
    const list = listRef.current;
    const item = list?.children[i] as HTMLElement | undefined;
    if (!list || !item) return;
    if (center) list.scrollTop = item.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
    else if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }

  // ao abrir, a lista já vem rolada até o horário escolhido (ou o mais perto de agora)
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => scrollToIndex(active, true));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        openList();
        return;
      }
      const next = (active + (e.key === "ArrowDown" ? 1 : -1) + SLOTS.length) % SLOTS.length;
      setActive(next);
      setNavigated(true);
      setEdited(false);
      scrollToIndex(next, false);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault(); // não envia o formulário da janela
      if (open && navigated && active >= 0) choose(SLOTS[active]);
      else {
        commit();
        setOpen(false);
      }
      return;
    }
    if (e.key === "Tab") {
      commit();
      setOpen(false);
    }
  }

  return (
    <div ref={wrapRef} className={cn("relative", className)} title={title}>
      <input
        type="text"
        inputMode="numeric"
        maxLength={5}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-label={ariaLabel}
        value={text}
        placeholder={placeholder}
        disabled={disabled}
        onFocus={openList}
        onClick={openList}
        onChange={(e) => {
          setText(e.target.value);
          setEdited(true);
          setNavigated(false);
        }}
        onBlur={commit}
        onKeyDown={onKey}
        className={cn(GLASS_FIELD, "num pr-9 disabled:opacity-50")}
      />
      <Clock className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60" />
      <FloatingPanel
        open={open}
        anchorRef={wrapRef}
        onClose={() => {
          commit();
          setOpen(false);
        }}
        width="anchor"
        height={240}
        role="listbox"
        label="Horários"
      >
        {/* mousedown sem default: o foco fica no campo, então clicar num horário não dispara o blur */}
        <div id={listId} ref={listRef} onMouseDown={(e) => e.preventDefault()} className="relative max-h-[230px] overflow-y-auto">
          {SLOTS.map((s, i) => (
            <button
              key={s}
              id={`${listId}-${i}`}
              type="button"
              tabIndex={-1}
              role="option"
              aria-selected={s === value}
              onClick={() => choose(s)}
              className={cn(
                "num flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-white transition-colors hover:bg-white/10",
                s === value && "bg-white/15 font-semibold",
                i === active && s !== value && "bg-white/10"
              )}
            >
              {s}
              {s === value && <Check className="h-3.5 w-3.5" />}
            </button>
          ))}
        </div>
      </FloatingPanel>
    </div>
  );
}
