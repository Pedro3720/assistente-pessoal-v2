import type {
  ActiveWorkout,
  DoneSet,
  ExerciseHistory,
  ExerciseKind,
  GymRoutine,
  RoutineDraft,
  RoutineSet,
  SetRecord,
  WorkoutExercise,
  WorkoutPayload,
  WorkoutSet,
} from "@/types/gym";
import { suggestion } from "./previous";
import { addBest, checkRecord } from "./records";
import { routineChanged, toDraft } from "./routine";

const emptySet = (): WorkoutSet => ({ weight: "", reps: "", done: false, pr: null });

/** "22,5" → 22.5; vazio ou inválido → null. */
export function parseText(t: string): number | null {
  const s = t.trim().replace(",", ".");
  if (s === "" || s === ".") return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function startWorkout(args: {
  routine: GymRoutine | null;
  kinds: Map<number, ExerciseKind>;
  history: Record<number, ExerciseHistory>;
  rest_seconds: number;
  user_id: string;
  client_id: string;
  now: string;
}): ActiveWorkout {
  const { routine, kinds } = args;
  let key = 1;
  const exercises: WorkoutExercise[] = (routine?.exercises ?? []).map((e) => ({
    key: key++,
    exercise_id: e.exercise_id,
    kind: kinds.get(e.exercise_id) ?? "weight_reps",
    fixedNote: e.notes,
    note: "",
    plan: e.sets.map((s) => ({ ...s })),
    sets: (e.sets.length ? e.sets : [{ weight_kg: null, reps: null }]).map(emptySet),
  }));
  return {
    v: 1,
    client_id: args.client_id,
    user_id: args.user_id,
    routine_id: routine?.id ?? null,
    routine: routine ? toDraft(routine) : null,
    title: routine?.name ?? "Treino livre",
    started_at: args.now,
    exercises,
    history: args.history,
    rest_seconds: args.rest_seconds,
    rest_end: null,
    rest_total: args.rest_seconds,
    next_key: key,
  };
}

function mapEx(w: ActiveWorkout, key: number, fn: (e: WorkoutExercise) => WorkoutExercise): ActiveWorkout {
  return { ...w, exercises: w.exercises.map((e) => (e.key === key ? fn(e) : e)) };
}

/** Exercício novo durante o treino: tantas séries quanto a última vez (mínimo 1). */
export function addExercises(w: ActiveWorkout, ids: number[], kinds: Map<number, ExerciseKind>): ActiveWorkout {
  let key = w.next_key;
  const added = ids.map((id) => ({
    key: key++,
    exercise_id: id,
    kind: kinds.get(id) ?? ("weight_reps" as ExerciseKind),
    fixedNote: null,
    note: "",
    plan: [],
    sets: Array.from({ length: Math.max(1, w.history[id]?.last.length ?? 0) }, emptySet),
  }));
  return { ...w, exercises: [...w.exercises, ...added], next_key: key };
}

export function removeExercise(w: ActiveWorkout, key: number): ActiveWorkout {
  return { ...w, exercises: w.exercises.filter((e) => e.key !== key) };
}

/** Troca o exercício mantendo o número de séries (valores e marcas zeram). */
export function replaceExercise(w: ActiveWorkout, key: number, id: number, kinds: Map<number, ExerciseKind>): ActiveWorkout {
  return mapEx(w, key, (e) => ({
    ...e,
    exercise_id: id,
    kind: kinds.get(id) ?? "weight_reps",
    fixedNote: null,
    plan: [],
    sets: e.sets.map(emptySet),
  }));
}

export function moveExercise(w: ActiveWorkout, key: number, dir: -1 | 1): ActiveWorkout {
  const i = w.exercises.findIndex((e) => e.key === key);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= w.exercises.length) return w;
  const next = [...w.exercises];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return { ...w, exercises: next };
}

export function addSet(w: ActiveWorkout, key: number): ActiveWorkout {
  return mapEx(w, key, (e) => ({ ...e, sets: [...e.sets, emptySet()] }));
}

export function removeSet(w: ActiveWorkout, key: number, i: number): ActiveWorkout {
  return mapEx(w, key, (e) => ({ ...e, sets: e.sets.filter((_, j) => j !== i) }));
}

/** Edita a série. Se ela já estava marcada, refaz a conta do recorde com os valores novos (o texto digitado fica como está). */
export function editSet(w: ActiveWorkout, key: number, i: number, patch: Partial<Pick<WorkoutSet, "weight" | "reps">>): ActiveWorkout {
  const next = mapEx(w, key, (e) => ({ ...e, sets: e.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  const e = next.exercises.find((x) => x.key === key);
  if (!e?.sets[i]?.done) return next;
  const done = doneValues(next, e, i);
  const pr = done ? recordFor(next, e, i, done) : null;
  return mapEx(next, key, (x) => ({ ...x, sets: x.sets.map((s, j) => (j === i ? { ...s, pr } : s)) }));
}

export function editNote(w: ActiveWorkout, key: number, note: string): ActiveWorkout {
  return mapEx(w, key, (e) => ({ ...e, note }));
}

/** Sugestão (em cinza) de uma série. */
export function setHint(w: ActiveWorkout, e: WorkoutExercise, i: number): RoutineSet {
  return suggestion(w.history[e.exercise_id], e.plan, i);
}

/** Valores efetivos de uma série: o digitado, senão a sugestão. */
export function effectiveSet(w: ActiveWorkout, e: WorkoutExercise, i: number): { weight_kg: number | null; reps: number | null } {
  const s = e.sets[i]!;
  const hint = setHint(w, e, i);
  return {
    weight_kg: e.kind === "reps" ? null : (parseText(s.weight) ?? hint.weight_kg),
    reps: parseText(s.reps) ?? hint.reps,
  };
}

/**
 * Marca ou desmarca a série. Ao marcar, campo vazio usa a sugestão; sem valor nenhum, devolve `error`.
 * O recorde compara com o histórico e com as outras séries já marcadas deste exercício no treino.
 */
export function toggleDone(
  w: ActiveWorkout,
  key: number,
  i: number
): { state: ActiveWorkout; record: SetRecord | null; error?: string } {
  const e = w.exercises.find((x) => x.key === key);
  if (!e || !e.sets[i]) return { state: w, record: null };
  if (e.sets[i]!.done) {
    return { state: mapEx(w, key, (x) => ({ ...x, sets: x.sets.map((s, j) => (j === i ? { ...s, done: false, pr: null } : s)) })), record: null };
  }
  const done = doneValues(w, e, i);
  if (!done) {
    return { state: w, record: null, error: e.kind === "reps" ? "Preencha as repetições" : "Preencha a carga e as repetições" };
  }
  const pr = recordFor(w, e, i, done);
  const state = mapEx(w, key, (x) => ({
    ...x,
    sets: x.sets.map((s, j) =>
      j === i ? { weight: done.weight_kg === null ? "" : String(done.weight_kg), reps: String(done.reps), done: true, pr } : s
    ),
  }));
  return { state, record: pr };
}

/** Valores que a série grava ao ser marcada (vazio usa a sugestão); null quando falta valor. */
function doneValues(w: ActiveWorkout, e: WorkoutExercise, i: number): DoneSet | null {
  const v = effectiveSet(w, e, i);
  if (v.reps === null || (e.kind === "weight_reps" && v.weight_kg === null)) return null;
  return { weight_kg: e.kind === "reps" ? null : Math.round(v.weight_kg! * 100) / 100, reps: Math.trunc(v.reps) };
}

/** Recorde da série i contra o histórico e as outras séries marcadas deste exercício no treino. */
function recordFor(w: ActiveWorkout, e: WorkoutExercise, i: number, done: DoneSet): SetRecord | null {
  let bests = w.history[e.exercise_id]?.bests ?? [];
  // séries marcadas deste exercício em todo o treino (o mesmo exercício pode aparecer duas vezes)
  for (const other of w.exercises) {
    if (other.exercise_id !== e.exercise_id) continue;
    other.sets.forEach((s, j) => {
      if (!s.done || (other.key === e.key && j === i)) return;
      bests = addBest(bests, { weight_kg: parseText(s.weight), reps: parseText(s.reps) ?? 0 });
    });
  }
  const r = checkRecord(w.history[e.exercise_id]?.bests.length ? bests : [], done, e.kind);
  return r.weight || r.reps ? r : null;
}

function doneSets(e: WorkoutExercise): DoneSet[] {
  return e.sets
    .filter((s) => s.done)
    .map((s) => ({ weight_kg: e.kind === "reps" ? null : parseText(s.weight), reps: parseText(s.reps) ?? 0 }));
}

/** Volume (kg × reps das séries marcadas com carga) e número de séries marcadas. */
export function summary(w: ActiveWorkout): { volume: number; sets: number } {
  let volume = 0;
  let sets = 0;
  for (const e of w.exercises) {
    for (const s of doneSets(e)) {
      sets++;
      volume += (s.weight_kg ?? 0) * s.reps;
    }
  }
  return { volume: Math.round(volume * 100) / 100, sets };
}

export function undoneCount(w: ActiveWorkout): number {
  return w.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
}

export function recordCount(w: ActiveWorkout): number {
  return w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done && s.pr).length, 0);
}

/** O que vai para o banco: só séries marcadas (exercício sem nenhuma marcada fica de fora). */
export function toPayload(w: ActiveWorkout, f: { title: string; notes: string; ended_at: string; started_at?: string }): WorkoutPayload {
  return {
    client_id: w.client_id,
    routine_id: w.routine_id,
    title: f.title.trim() || w.title,
    notes: f.notes.trim() || null,
    started_at: f.started_at ?? w.started_at,
    ended_at: f.ended_at,
    exercises: w.exercises
      .map((e) => ({ exercise_id: e.exercise_id, notes: e.note.trim() || null, sets: doneSets(e) }))
      .filter((e) => e.sets.length > 0),
  };
}

/**
 * Ficha com a estrutura e os valores do treino: série marcada leva o que foi feito; não marcada mantém a
 * ficha (se existir naquela posição). Com ficha de origem, devolve o id dela (atualizar).
 */
export function routineFromWorkout(w: ActiveWorkout, name: string) {
  return {
    ...(w.routine_id ? { id: w.routine_id } : {}),
    name: name.trim(),
    notes: w.routine?.notes || null,
    folder_id: w.routine?.folder_id ?? null,
    exercises: w.exercises
      .map((e) => ({
        exercise_id: e.exercise_id,
        notes: e.fixedNote,
        sets: e.sets
          .map((s, i): RoutineSet | null => {
            if (s.done) return { weight_kg: e.kind === "reps" ? null : parseText(s.weight), reps: parseText(s.reps) };
            return e.plan[i] ? { ...e.plan[i]! } : null;
          })
          .filter((s): s is RoutineSet => s !== null),
      }))
      .filter((e) => e.sets.length > 0),
  };
}

/** A ficha mudaria com este treino? (estrutura ou valores) */
export function differsFromRoutine(w: ActiveWorkout): boolean {
  if (!w.routine) return false;
  const r = routineFromWorkout(w, w.routine.name);
  const draft: RoutineDraft = { name: w.routine.name, notes: w.routine.notes, folder_id: w.routine.folder_id, exercises: r.exercises };
  return routineChanged(w.routine, draft);
}
