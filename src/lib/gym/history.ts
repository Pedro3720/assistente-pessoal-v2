import type { Best, DoneSet, ExerciseKind } from "@/types/gym";
import { addBest, workoutRecords, type RecordHit } from "./records";

export interface WorkoutLike {
  id: number;
  started_at: string;
  ended_at: string;
  exercises: { exercise_id: number; sets: DoneSet[] }[];
}

/**
 * Recordes de cada treino no momento em que foi feito: percorre os treinos em ordem cronológica.
 * Como nada é gravado, editar ou apagar um treino recalcula tudo.
 */
export function markRecords(workouts: WorkoutLike[], kinds: Map<number, ExerciseKind>): Record<number, RecordHit[]> {
  const sorted = [...workouts].sort((a, b) => a.started_at.localeCompare(b.started_at) || a.id - b.id);
  let bests: Record<number, Best[]> = {};
  const out: Record<number, RecordHit[]> = {};
  for (const w of sorted) {
    const exercises = w.exercises.map((e) => ({ exercise_id: e.exercise_id, kind: kinds.get(e.exercise_id) ?? ("weight_reps" as ExerciseKind), sets: e.sets }));
    const hits = workoutRecords(bests, exercises);
    if (hits.length) out[w.id] = hits;
    const next = { ...bests };
    for (const e of exercises) for (const s of e.sets) next[e.exercise_id] = addBest(next[e.exercise_id] ?? [], s);
    bests = next;
  }
  return out;
}

export interface DatedSet {
  weight_kg: number | null;
  reps: number;
  at: string;
}

/** Recordes atuais de um exercício: maior carga, as 5 maiores cargas com o máximo de reps, e mais reps. */
export function currentBests(sets: DatedSet[]): { maxWeight: DatedSet | null; byWeight: DatedSet[]; maxReps: DatedSet | null } {
  if (sets.length === 0) return { maxWeight: null, byWeight: [], maxReps: null };
  const perWeight = new Map<number, DatedSet>();
  let maxReps: DatedSet | null = null;
  for (const s of sets) {
    const kg = s.weight_kg ?? 0;
    const cur = perWeight.get(kg);
    if (!cur || s.reps > cur.reps) perWeight.set(kg, s);
    if (!maxReps || s.reps > maxReps.reps) maxReps = s;
  }
  const byWeight = [...perWeight.entries()].sort((a, b) => b[0] - a[0]).map(([, s]) => s);
  const maxWeight = byWeight[0] && (byWeight[0].weight_kg ?? 0) > 0 ? byWeight[0] : null;
  return { maxWeight, byWeight: byWeight.filter((s) => (s.weight_kg ?? 0) > 0).slice(0, 5), maxReps };
}

const MONTH_KEY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" });
const MONTH_LABEL = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", month: "long", year: "numeric" });

/** Agrupa por mês (fuso de São Paulo), meses e treinos do mais recente para o mais antigo. */
export function groupByMonth<T extends { id: number; started_at: string }>(items: T[]): { key: string; label: string; items: T[] }[] {
  const sorted = [...items].sort((a, b) => b.started_at.localeCompare(a.started_at) || b.id - a.id);
  const groups: { key: string; label: string; items: T[] }[] = [];
  for (const it of sorted) {
    const d = new Date(it.started_at);
    const key = MONTH_KEY.format(d);
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = { key, label: MONTH_LABEL.format(d), items: [] };
      groups.push(g);
    }
    g.items.push(it);
  }
  return groups;
}

/** "4 × Supino Inclinado (Halter), 3 × Crucifixo (Máquina)" */
export function workoutCardSummary(w: Pick<WorkoutLike, "exercises">, names: Map<number, string>): string {
  return w.exercises.map((e) => `${e.sets.length} × ${names.get(e.exercise_id) ?? "Exercício"}`).join(", ");
}

export function workoutTotals(w: WorkoutLike): { volume: number; sets: number; seconds: number } {
  let volume = 0;
  let sets = 0;
  for (const e of w.exercises)
    for (const s of e.sets) {
      sets++;
      volume += (s.weight_kg ?? 0) * s.reps;
    }
  const seconds = Math.max(0, (new Date(w.ended_at).getTime() - new Date(w.started_at).getTime()) / 1000);
  return { volume: Math.round(volume * 100) / 100, sets, seconds };
}
