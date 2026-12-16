import type { ExerciseHistory, RoutineSet } from "@/types/gym";
import { addBest } from "./records";

/** Linha lida do banco: um exercício de um treino, com as séries. */
export interface HistoryRow {
  exercise_id: number;
  workout_id: number;
  started_at: string;
  position: number;
  sets: { position: number; weight_kg: number | string | null; reps: number }[];
}

const num = (v: number | string | null) => (v === null ? null : Number(v));

/** Monta, por exercício, a última vez (do treino mais recente) e os melhores de todos os treinos. */
export function buildHistory(rows: HistoryRow[]): Record<number, ExerciseHistory> {
  const out: Record<number, ExerciseHistory> = {};
  const sorted = [...rows].sort((a, b) => a.started_at.localeCompare(b.started_at) || a.workout_id - b.workout_id || a.position - b.position);
  for (const row of sorted) {
    const sets = [...row.sets].sort((a, b) => a.position - b.position).map((s) => ({ weight_kg: num(s.weight_kg), reps: s.reps }));
    const prev = out[row.exercise_id];
    let bests = prev?.bests ?? [];
    for (const s of sets) bests = addBest(bests, s);
    // o mesmo exercício duas vezes no mesmo treino: a última vez junta as duas
    const sameWorkout = prev && prev.lastAt === row.started_at;
    out[row.exercise_id] = {
      last: sameWorkout ? [...prev.last, ...sets] : sets,
      bests,
      lastAt: row.started_at,
    };
  }
  return out;
}

/** Valor sugerido (em cinza) da série `i`: a última vez na mesma posição, senão a ficha. */
export function suggestion(history: ExerciseHistory | undefined, plan: RoutineSet[], i: number): RoutineSet {
  const prev = history?.last[i];
  if (prev) return { weight_kg: prev.weight_kg, reps: prev.reps };
  const p = plan[i];
  return p ? { weight_kg: p.weight_kg, reps: p.reps } : { weight_kg: null, reps: null };
}
