import type { Best, DoneSet, ExerciseKind, SetRecord } from "@/types/gym";

const w = (s: { weight_kg: number | null }) => s.weight_kg ?? 0;

/**
 * Recorde de uma série contra os melhores anteriores.
 * Carga: maior que todas as anteriores (não vale para "só reps").
 * Reps: mais reps que todas as anteriores com carga igual ou maior (só reps: mais que todas).
 * Sem histórico, nada é recorde (primeira vez não conta).
 */
export function checkRecord(bests: Best[], set: DoneSet, kind: ExerciseKind): SetRecord {
  if (bests.length === 0) return { weight: false, reps: false };
  if (kind === "reps") {
    const maxReps = Math.max(...bests.map((b) => b[1]));
    return { weight: false, reps: set.reps > maxReps };
  }
  const kg = w(set);
  const maxKg = Math.max(...bests.map((b) => b[0]));
  const heavier = bests.filter((b) => b[0] >= kg);
  return {
    weight: kg > maxKg,
    reps: heavier.length > 0 && set.reps > Math.max(...heavier.map((b) => b[1])),
  };
}

/** Junta uma série aos melhores (máximo de reps por carga), ordenado por carga. */
export function addBest(bests: Best[], set: DoneSet): Best[] {
  const kg = w(set);
  const i = bests.findIndex((b) => b[0] === kg);
  if (i >= 0) {
    if (bests[i]![1] >= set.reps) return bests;
    return bests.map((b, j) => (j === i ? [kg, set.reps] : b));
  }
  return [...bests, [kg, set.reps] as Best].sort((a, b) => a[0] - b[0]);
}

export interface RecordHit extends SetRecord {
  exercise_id: number;
  set: number;
}

/** Recordes de um treino inteiro, em ordem; as séries anteriores do próprio treino contam como histórico. */
export function workoutRecords(
  prior: Record<number, Best[]>,
  exercises: { exercise_id: number; kind: ExerciseKind; sets: DoneSet[] }[]
): RecordHit[] {
  const bests: Record<number, Best[]> = { ...prior };
  const hits: RecordHit[] = [];
  for (const ex of exercises) {
    // primeira vez com o exercício: o treino inteiro só forma o histórico
    const counts = (prior[ex.exercise_id]?.length ?? 0) > 0;
    ex.sets.forEach((s, i) => {
      const cur = bests[ex.exercise_id] ?? [];
      const r = checkRecord(cur, s, ex.kind);
      if (counts && (r.weight || r.reps)) hits.push({ exercise_id: ex.exercise_id, set: i, ...r });
      bests[ex.exercise_id] = addBest(cur, s);
    });
  }
  return hits;
}
