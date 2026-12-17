"use client";

import { Check, MoreHorizontal, Plus, Trophy, X } from "lucide-react";
import { Link } from "next-view-transitions";
import { GlassCard, GLASS_FIELD } from "@/components/immersive";
import { formatKg } from "@/lib/gym/constants";
import { setHint } from "@/lib/gym/workout-state";
import { cn } from "@/lib/utils";
import type { ActiveWorkout, GymExercise, WorkoutExercise } from "@/types/gym";
import { ExerciseAvatar } from "../chips";

export type Field = "weight" | "reps";
export interface FieldRef {
  key: number;
  i: number;
  field: Field;
}

const show = (t: string) => t.replace(".", ",");

/** Texto da coluna "Anterior": "42,5 × 8", "× 15" (só reps) ou "-". */
function previousLabel(w: ActiveWorkout, e: WorkoutExercise, i: number): string {
  const p = w.history[e.exercise_id]?.last[i];
  if (!p) return "-";
  return e.kind === "reps" || p.weight_kg === null ? `× ${p.reps}` : `${formatKg(p.weight_kg)} × ${p.reps}`;
}

export function WorkoutExerciseCard({
  workout,
  ex,
  info,
  index,
  mobile,
  active,
  onFocusField,
  onEdit,
  onToggle,
  onAddSet,
  onRemoveSet,
  onNote,
  onMenu,
}: {
  workout: ActiveWorkout;
  ex: WorkoutExercise;
  info: GymExercise | undefined;
  index: number;
  mobile: boolean;
  active: FieldRef | null;
  onFocusField: (f: FieldRef) => void;
  onEdit: (i: number, field: Field, value: string) => void;
  onToggle: (i: number) => void;
  onAddSet: () => void;
  onRemoveSet: (i: number) => void;
  onNote: (note: string) => void;
  onMenu: () => void;
}) {
  const withWeight = ex.kind === "weight_reps";
  const cols = withWeight ? "grid-cols-[2.25rem_minmax(0,1fr)_4.25rem_3.75rem_2.5rem]" : "grid-cols-[2.25rem_minmax(0,1fr)_4.25rem_2.5rem]";

  function cell(i: number, field: Field) {
    const s = ex.sets[i]!;
    const hint = setHint(workout, ex, i);
    const hintValue = field === "weight" ? hint.weight_kg : hint.reps;
    const placeholder = hintValue === null ? "-" : field === "weight" ? formatKg(hintValue) : String(hintValue);
    const value = field === "weight" ? s.weight : s.reps;
    const isActive = active?.key === ex.key && active.i === i && active.field === field;
    const base = cn(
      "h-9 w-full rounded-lg border text-center text-sm font-semibold tabular-nums outline-none transition-colors",
      s.done ? "border-transparent bg-transparent text-white" : "border-white/10 bg-white/10 text-white",
      isActive && "border-white/60 bg-white/20"
    );
    const label = `${field === "weight" ? "Carga" : "Repetições"} da série ${i + 1}`;
    if (mobile) {
      return (
        <button type="button" aria-label={label} onClick={() => onFocusField({ key: ex.key, i, field })} className={base}>
          {value ? show(value) : <span className="text-white/35">{placeholder}</span>}
        </button>
      );
    }
    return (
      <input
        value={show(value)}
        inputMode={field === "weight" ? "decimal" : "numeric"}
        aria-label={label}
        placeholder={placeholder}
        onFocus={(e) => {
          e.target.select();
          onFocusField({ key: ex.key, i, field });
        }}
        onChange={(e) => {
          const t = e.target.value.replace(",", ".").replace(field === "weight" ? /[^\d.]/g : /[^\d]/g, "");
          onEdit(i, field, t);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onToggle(i);
          }
        }}
        className={cn(base, "placeholder:text-white/35")}
      />
    );
  }

  return (
    <GlassCard body="padded">
      <div className="mb-2 flex items-center gap-3">
        <span className="w-5 text-center text-sm font-bold text-white/50">{index + 1}</span>
        <ExerciseAvatar exercise={info} />
        <Link href={`/academia/exercicios/${ex.exercise_id}`} className="min-w-0 flex-1 truncate font-display text-base font-bold hover:underline">
          {info?.name ?? "Exercício"}
        </Link>
        <button
          type="button"
          onClick={onMenu}
          aria-label={`Ações de ${info?.name ?? "exercício"}`}
          className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </div>
      {ex.fixedNote && <p className="mb-2 rounded-xl bg-amber-300/10 px-3 py-2 text-[13px] text-amber-100/90">{ex.fixedNote}</p>}
      <input
        value={ex.note}
        onChange={(e) => onNote(e.target.value)}
        maxLength={500}
        placeholder="Nota deste treino"
        aria-label="Nota deste treino"
        className={cn(GLASS_FIELD, "mb-3 py-2 text-[13px]")}
      />

      <div className={cn("grid items-center gap-1.5 px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-white/50", cols)}>
        <span className="text-center">Série</span>
        <span>Anterior</span>
        {withWeight && <span className="text-center">kg</span>}
        <span className="text-center">Reps</span>
        <span className="text-center">
          <Check className="mx-auto h-3.5 w-3.5" />
        </span>
      </div>

      <div className="space-y-1">
        {ex.sets.map((s, i) => (
          <div
            key={i}
            className={cn("group grid items-center gap-1.5 rounded-xl px-1 py-1 transition-colors", cols, s.done ? "bg-emerald-500/25" : i % 2 === 1 && "bg-white/[0.04]")}
          >
            <button
              type="button"
              onClick={() => onRemoveSet(i)}
              title="Remover série"
              aria-label={`Remover série ${i + 1}`}
              className="relative grid h-8 place-items-center rounded-lg text-sm font-bold text-white/85 hover:bg-white/10"
            >
              <span className="group-hover:hidden">
                {s.pr ? <Trophy className="h-4 w-4 text-amber-300" aria-label="Recorde" /> : i + 1}
              </span>
              <X className="hidden h-4 w-4 text-white/60 group-hover:block" />
            </button>
            <span className="truncate text-xs tabular-nums text-white/50">{previousLabel(workout, ex, i)}</span>
            {withWeight && cell(i, "weight")}
            {cell(i, "reps")}
            <button
              type="button"
              onClick={() => onToggle(i)}
              aria-label={s.done ? `Desmarcar série ${i + 1}` : `Marcar série ${i + 1}`}
              aria-pressed={s.done}
              className={cn(
                "grid h-9 w-full place-items-center rounded-lg transition-colors",
                s.done ? "bg-emerald-500 text-white" : "bg-white/10 text-white/60 hover:bg-white/20"
              )}
            >
              <Check className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onAddSet}
        disabled={ex.sets.length >= 50}
        className="mt-2 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-white/10 text-sm font-medium text-white hover:bg-white/20 disabled:opacity-50"
      >
        <Plus className="h-4 w-4" /> Adicionar série
      </button>
    </GlassCard>
  );
}
