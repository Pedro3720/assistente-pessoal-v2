import type { GymExercise, GymFolder, GymRoutine, RoutineDraft, RoutineExercise } from "@/types/gym";

/** Linha do card: até `max` nomes de exercício, com "..." se houver mais. */
export function routineSummary(r: GymRoutine, byId: Map<number, GymExercise>, max = 3): string {
  if (r.exercises.length === 0) return "Sem exercícios";
  const names = r.exercises.slice(0, max).map((e) => byId.get(e.exercise_id)?.name ?? "Exercício removido");
  return names.join(", ") + (r.exercises.length > max ? "..." : "");
}

export interface RoutineGroup {
  folder: GymFolder | null;
  routines: GymRoutine[];
}

/** Pastas na ordem de `position` (inclusive as vazias) e "Sem pasta" por último, só se tiver ficha. */
export function groupRoutines(routines: GymRoutine[], folders: GymFolder[]): RoutineGroup[] {
  const byPos = <T extends { position: number; id: number }>(a: T, b: T) => a.position - b.position || a.id - b.id;
  const sorted = [...routines].sort(byPos);
  const known = new Set(folders.map((f) => f.id));
  const groups: RoutineGroup[] = [...folders].sort(byPos).map((folder) => ({
    folder,
    routines: sorted.filter((r) => r.folder_id === folder.id),
  }));
  const loose = sorted.filter((r) => r.folder_id === null || !known.has(r.folder_id));
  if (loose.length > 0) groups.push({ folder: null, routines: loose });
  return groups;
}

function cloneExercises(list: RoutineExercise[]): RoutineExercise[] {
  return list.map((e) => ({ exercise_id: e.exercise_id, notes: e.notes, sets: e.sets.map((s) => ({ ...s })) }));
}

/** Conteúdo de uma cópia da ficha (sem id e sem posição; a função do banco decide a posição). */
export function duplicateRoutine(r: GymRoutine): Omit<GymRoutine, "id" | "position"> {
  return { name: `${r.name} (cópia)`, folder_id: r.folder_id, notes: r.notes, exercises: cloneExercises(r.exercises) };
}

/** Rascunho editável a partir de uma ficha salva. */
export function toDraft(r: Pick<GymRoutine, "name" | "notes" | "folder_id" | "exercises">): RoutineDraft {
  return { name: r.name, notes: r.notes ?? "", folder_id: r.folder_id, exercises: cloneExercises(r.exercises) };
}

function canonical(d: RoutineDraft) {
  return JSON.stringify({
    name: d.name.trim(),
    notes: d.notes.trim(),
    folder_id: d.folder_id,
    exercises: d.exercises.map((e) => ({
      exercise_id: e.exercise_id,
      notes: (e.notes ?? "").trim(),
      sets: e.sets.map((s) => [s.weight_kg ?? null, s.reps ?? null]),
    })),
  });
}

/** true se o rascunho mudou de verdade (espaços nas pontas e nota vazia/null não contam). */
export function routineChanged(a: RoutineDraft, b: RoutineDraft): boolean {
  return canonical(a) !== canonical(b);
}
