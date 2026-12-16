import { createClient } from "@/lib/supabase/server";
import { buildHistory, type HistoryRow } from "@/lib/gym/previous";
import { workoutRecords, type RecordHit } from "@/lib/gym/records";
import type { Best, ExerciseHistory, GymExercise, GymFolder, GymRoutine } from "@/types/gym";

/** A migração 0027 ainda não rodou (a página mostra o aviso de vidro em vez de quebrar). */
export class GymNotInstalled extends Error {
  constructor() {
    super("As tabelas da Academia ainda não existem no banco.");
  }
}

type PgError = { code?: string; message: string } | null;

function check(error: PgError) {
  if (!error) return;
  // 42P01 = tabela não existe; PGRST205 = não está no schema cache
  if (error.code === "42P01" || error.code === "PGRST205") throw new GymNotInstalled();
  throw new Error(error.message);
}

const EXERCISE_COLS = "id, user_id, name, equipment, primary_muscle, secondary_muscles, kind, archived";
const ROUTINE_COLS =
  "id, folder_id, name, notes, position, gym_routine_exercises(exercise_id, position, notes, gym_routine_sets(position, weight_kg, reps))";

type RoutineRow = {
  id: number;
  folder_id: number | null;
  name: string;
  notes: string | null;
  position: number;
  gym_routine_exercises: {
    exercise_id: number;
    position: number;
    notes: string | null;
    gym_routine_sets: { position: number; weight_kg: number | string | null; reps: number | null }[];
  }[];
};

const num = (v: number | string | null): number | null => (v === null ? null : Number(v));

function toRoutine(r: RoutineRow): GymRoutine {
  return {
    id: r.id,
    folder_id: r.folder_id,
    name: r.name,
    notes: r.notes,
    position: r.position,
    exercises: [...(r.gym_routine_exercises ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((e) => ({
        exercise_id: e.exercise_id,
        notes: e.notes,
        sets: [...(e.gym_routine_sets ?? [])]
          .sort((a, b) => a.position - b.position)
          .map((s) => ({ weight_kg: num(s.weight_kg), reps: s.reps })),
      })),
  };
}

/** Lista base + exercícios do usuário (inclusive arquivados, para resolver nomes em fichas antigas). */
export async function getGymExercises(): Promise<GymExercise[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("gym_exercises").select(EXERCISE_COLS).order("name");
  check(error);
  return (data ?? []) as GymExercise[];
}

export async function getGymHome(): Promise<{ folders: GymFolder[]; routines: GymRoutine[]; exercises: GymExercise[] }> {
  const supabase = await createClient();
  const [folders, routines, exercises] = await Promise.all([
    supabase.from("gym_folders").select("id, name, position").order("position").order("id"),
    supabase.from("gym_routines").select(ROUTINE_COLS).order("position").order("id"),
    supabase.from("gym_exercises").select(EXERCISE_COLS).order("name"),
  ]);
  check(folders.error);
  check(routines.error);
  check(exercises.error);
  return {
    folders: (folders.data ?? []) as GymFolder[],
    routines: ((routines.data ?? []) as unknown as RoutineRow[]).map(toRoutine),
    exercises: (exercises.data ?? []) as GymExercise[],
  };
}

export async function getGymFolders(): Promise<GymFolder[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("gym_folders").select("id, name, position").order("position").order("id");
  check(error);
  return (data ?? []) as GymFolder[];
}

export async function getRoutine(id: number): Promise<GymRoutine | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("gym_routines").select(ROUTINE_COLS).eq("id", id).maybeSingle();
  check(error);
  return data ? toRoutine(data as unknown as RoutineRow) : null;
}

// ── Etapa 2: treinos ───────────────────────────────────────

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

type HistoryDbRow = {
  exercise_id: number;
  workout_id: number;
  position: number;
  gym_workouts: { started_at: string } | null;
  gym_workout_sets: { position: number; weight_kg: number | string | null; reps: number }[];
};

/** Séries passadas por exercício (no máximo os 2000 registros de exercício mais recentes). */
async function fetchHistoryRows(supabase: SupabaseServer, opts: { before?: string } = {}): Promise<HistoryRow[]> {
  let q = supabase
    .from("gym_workout_exercises")
    .select("exercise_id, workout_id, position, gym_workouts!inner(started_at), gym_workout_sets(position, weight_kg, reps)")
    .order("workout_id", { ascending: false })
    .limit(2000);
  if (opts.before) q = q.lt("gym_workouts.started_at", opts.before);
  const { data, error } = await q;
  check(error);
  return ((data ?? []) as unknown as HistoryDbRow[])
    .filter((r) => r.gym_workouts)
    .map((r) => ({
      exercise_id: r.exercise_id,
      workout_id: r.workout_id,
      position: r.position,
      started_at: r.gym_workouts!.started_at,
      sets: r.gym_workout_sets ?? [],
    }));
}

export async function getRestSeconds(): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("gym_settings").select("rest_seconds").maybeSingle();
  check(error);
  return data?.rest_seconds ?? 90;
}

export interface WorkoutContext {
  exercises: GymExercise[];
  history: Record<number, ExerciseHistory>;
  restSeconds: number;
  /** exercícios feitos mais recentemente primeiro (até 12) */
  recentIds: number[];
}

export async function getWorkoutContext(): Promise<WorkoutContext> {
  const supabase = await createClient();
  const [exercises, rows, restSeconds] = await Promise.all([getGymExercises(), fetchHistoryRows(supabase), getRestSeconds()]);
  const history = buildHistory(rows);
  const recentIds = Object.entries(history)
    .sort((a, b) => b[1].lastAt.localeCompare(a[1].lastAt))
    .slice(0, 12)
    .map(([id]) => Number(id));
  return { exercises, history, restSeconds, recentIds };
}

export interface WorkoutDetail {
  id: number;
  routine_id: number | null;
  title: string;
  notes: string | null;
  started_at: string;
  ended_at: string;
  exercises: { exercise_id: number; notes: string | null; sets: { weight_kg: number | null; reps: number }[] }[];
}

type WorkoutDbRow = {
  id: number;
  routine_id: number | null;
  title: string;
  notes: string | null;
  started_at: string;
  ended_at: string;
  gym_workout_exercises: {
    exercise_id: number;
    position: number;
    notes: string | null;
    gym_workout_sets: { position: number; weight_kg: number | string | null; reps: number }[];
  }[];
};

const WORKOUT_COLS =
  "id, routine_id, title, notes, started_at, ended_at, gym_workout_exercises(exercise_id, position, notes, gym_workout_sets(position, weight_kg, reps))";

function toWorkout(r: WorkoutDbRow): WorkoutDetail {
  return {
    id: r.id,
    routine_id: r.routine_id,
    title: r.title,
    notes: r.notes,
    started_at: r.started_at,
    ended_at: r.ended_at,
    exercises: [...(r.gym_workout_exercises ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((e) => ({
        exercise_id: e.exercise_id,
        notes: e.notes,
        sets: [...(e.gym_workout_sets ?? [])]
          .sort((a, b) => a.position - b.position)
          .map((s) => ({ weight_kg: num(s.weight_kg), reps: s.reps })),
      })),
  };
}

export async function getWorkout(id: number): Promise<WorkoutDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("gym_workouts").select(WORKOUT_COLS).eq("id", id).maybeSingle();
  check(error);
  return data ? toWorkout(data as unknown as WorkoutDbRow) : null;
}

/** Treino + número dele na contagem + recordes batidos nele (calculados com os treinos anteriores). */
export async function getWorkoutSummary(id: number): Promise<{
  workout: WorkoutDetail;
  number: number;
  records: RecordHit[];
  exercises: GymExercise[];
} | null> {
  const supabase = await createClient();
  const workout = await getWorkout(id);
  if (!workout) return null;
  const [countRes, rows, exercises] = await Promise.all([
    supabase.from("gym_workouts").select("id", { count: "exact", head: true }).lte("started_at", workout.started_at),
    fetchHistoryRows(supabase, { before: workout.started_at }),
    getGymExercises(),
  ]);
  check(countRes.error);
  const kinds = new Map(exercises.map((e) => [e.id, e.kind]));
  const prior: Record<number, Best[]> = {};
  for (const [exId, h] of Object.entries(buildHistory(rows))) prior[Number(exId)] = h.bests;
  const records = workoutRecords(
    prior,
    workout.exercises.map((e) => ({ exercise_id: e.exercise_id, kind: kinds.get(e.exercise_id) ?? "weight_reps", sets: e.sets }))
  );
  return { workout, number: countRes.count ?? 1, records, exercises };
}

// ── Etapa 3: histórico ─────────────────────────────────────

/** Todos os treinos (até 2000), do mais recente para o mais antigo, com exercícios e séries. */
export async function getAllWorkouts(): Promise<WorkoutDetail[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gym_workouts")
    .select(WORKOUT_COLS)
    .order("started_at", { ascending: false })
    .limit(2000);
  check(error);
  return ((data ?? []) as unknown as WorkoutDbRow[]).map(toWorkout);
}
