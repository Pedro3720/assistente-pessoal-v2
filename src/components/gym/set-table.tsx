"use client";

import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { formatKg } from "@/lib/gym/constants";
import { cn } from "@/lib/utils";
import type { ExerciseKind, RoutineSet } from "@/types/gym";

/** "22,5" ou "22.5" → 22.5; vazio → null; inválido → undefined (não muda o valor). */
export function parseNumber(text: string, decimals: boolean): number | null | undefined {
  const t = text.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return decimals ? Math.round(n * 100) / 100 : Math.trunc(n);
}

const CELL =
  "h-9 w-full rounded-lg border border-white/10 bg-white/10 text-center text-sm font-semibold text-white tabular-nums outline-none placeholder:text-white/35 focus:border-white/40";

export function NumberCell({
  value,
  decimals,
  onChange,
  label,
  placeholder,
}: {
  value: number | null;
  decimals: boolean;
  onChange: (v: number | null) => void;
  label: string;
  placeholder?: string;
}) {
  const [text, setText] = useState(decimals ? formatKg(value) : value === null ? "" : String(value));
  // valor mudou por fora (ex.: série copiada): reescreve o texto
  useEffect(() => {
    const parsed = parseNumber(text, decimals);
    if (parsed !== value) setText(decimals ? formatKg(value) : value === null ? "" : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      value={text}
      inputMode={decimals ? "decimal" : "numeric"}
      aria-label={label}
      placeholder={placeholder ?? "-"}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, "");
        setText(t);
        const n = parseNumber(t, decimals);
        if (n !== undefined) onChange(n);
      }}
      className={CELL}
    />
  );
}

/** Tabela de séries da ficha: SÉRIE | KG | REPS. Editável ou só leitura. */
export function SetTable({
  sets,
  kind,
  onChange,
}: {
  sets: RoutineSet[];
  kind: ExerciseKind;
  onChange?: (sets: RoutineSet[]) => void;
}) {
  const withWeight = kind === "weight_reps";
  const editable = Boolean(onChange);
  const cols = withWeight ? (editable ? "grid-cols-[3rem_1fr_1fr_2rem]" : "grid-cols-[3rem_1fr_1fr]") : editable ? "grid-cols-[3rem_1fr_2rem]" : "grid-cols-[3rem_1fr]";

  function update(i: number, patch: Partial<RoutineSet>) {
    onChange?.(sets.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  }

  return (
    <div>
      <div className={cn("grid items-center gap-2 px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/50", cols)}>
        <span className="text-center">Série</span>
        {withWeight && <span className="text-center">kg</span>}
        <span className="text-center">Reps</span>
        {editable && <span />}
      </div>
      {sets.length === 0 && <p className="px-1 py-2 text-sm text-white/55">Sem séries.</p>}
      {sets.map((s, i) => (
        <div key={i} className={cn("grid items-center gap-2 rounded-lg px-1 py-1", cols, i % 2 === 1 && "bg-white/[0.04]")}>
          <span className="text-center text-sm font-bold text-white/80">{i + 1}</span>
          {editable ? (
            <>
              {withWeight && <NumberCell value={s.weight_kg} decimals onChange={(v) => update(i, { weight_kg: v })} label={`Carga da série ${i + 1}`} />}
              <NumberCell value={s.reps} decimals={false} onChange={(v) => update(i, { reps: v })} label={`Repetições da série ${i + 1}`} />
              <button
                type="button"
                onClick={() => onChange?.(sets.filter((_, j) => j !== i))}
                aria-label={`Remover série ${i + 1}`}
                className="tap-44 grid h-8 w-8 place-items-center rounded-lg text-white/50 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              {withWeight && <span className="text-center text-sm font-semibold tabular-nums">{s.weight_kg === null ? "-" : formatKg(s.weight_kg)}</span>}
              <span className="text-center text-sm font-semibold tabular-nums">{s.reps ?? "-"}</span>
            </>
          )}
        </div>
      ))}
      {editable && (
        <button
          type="button"
          onClick={() => onChange?.([...sets, sets.length ? { ...sets[sets.length - 1]! } : { weight_kg: null, reps: null }])}
          disabled={sets.length >= 20}
          className="mt-2 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-white/10 text-sm font-medium text-white hover:bg-white/20 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> Adicionar série
        </button>
      )}
    </div>
  );
}
