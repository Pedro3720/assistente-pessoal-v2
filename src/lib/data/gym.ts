import { createClient } from "@/lib/supabase/server";
import type { RecordHit } from "@/lib/gym/records";
import type { DatedSet } from "@/lib/gym/history";
import type { ExerciseHistory, GymExercise, GymFolder, GymRoutine } from "@/types/gym";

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

/** Todas as fichas (a tela de treino escolhe a do ?ficha no aparelho, para funcionar também sem internet). */
export async function getRoutines(): Promise<GymRoutine[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("gym_routines").select(ROUTINE_COLS).order("position").order("id");
  check(error);
  return ((data ?? []) as unknown as RoutineRow[]).map(toRoutine);
}

export async function getRoutine(id: number): Promise<GymRoutine | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("gym_routines").select(ROUTINE_COLS).eq("id", id).maybeSingle();
  check(error);
  return data ? toRoutine(data as unknown as RoutineRow) : null;
}

// ── Etapa 2: treinos ───────────────────────────────────────

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

type SummaryRow = {
  exercise_id: number;
  last_at: string;
  last: { weight_kg: number | string | null; reps: number }[];
  bests: [number | string, number][];
};

/** Passado por exercício calculado no banco (sem o teto de linhas da API): última vez e melhores por carga. */
async function fetchHistory(supabase: SupabaseServer): Promise<Record<number, ExerciseHistory>> {
  const { data, error } = await supabase.rpc("gym_history_summary");
  check(error);
  const out: Record<number, ExerciseHistory> = {};
  for (const r of (data ?? []) as SummaryRow[]) {
    out[r.exercise_id] = {
      last: r.last.map((s) => ({ weight_kg: num(s.weight_kg), reps: s.reps })),
      bests: r.bests.map(([kg, reps]) => [Number(kg), reps]),
      lastAt: r.last_at,
    };
  }
  return out;
}

/** Recordes dos treinos pedidos, calculados no banco com a mesma regra de records.ts. */
async function fetchRecords(supabase: SupabaseServer, ids: number[]): Promise<Record<number, RecordHit[]>> {
  const out: Record<number, RecordHit[]> = {};
  if (ids.length === 0) return out;
  const { data, error } = await supabase.rpc("gym_workout_records", { p_workout_ids: ids });
  check(error);
  for (const r of (data ?? []) as { workout_id: number; exercise_id: number; set_index: number; weight: boolean; reps: boolean }[]) {
    (out[r.workout_id] ??= []).push({ exercise_id: r.exercise_id, set: r.set_index, weight: r.weight, reps: r.reps });
  }
  return out;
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
  const [exercises, history, restSeconds] = await Promise.all([getGymExercises(), fetchHistory(supabase), getRestSeconds()]);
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

/** Treino + número dele na contagem + recordes batidos nele + o treino anterior da mesma ficha. */
export async function getWorkoutSummary(id: number): Promise<{
  workout: WorkoutDetail;
  number: number;
  records: RecordHit[];
  exercises: GymExercise[];
  previous: WorkoutDetail | null;
} | null> {
  const supabase = await createClient();
  const workout = await getWorkout(id);
  if (!workout) return null;
  const [countRes, records, exercises, prevRes] = await Promise.all([
    supabase.from("gym_workouts").select("id", { count: "exact", head: true }).lte("started_at", workout.started_at),
    fetchRecords(supabase, [id]),
    getGymExercises(),
    workout.routine_id === null
      ? Promise.resolve({ data: null, error: null })
      : supabase
          .from("gym_workouts")
          .select(WORKOUT_COLS)
          .eq("routine_id", workout.routine_id)
          .lt("started_at", workout.started_at)
          .order("started_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
  ]);
  check(countRes.error);
  check(prevRes.error);
  return {
    workout,
    number: countRes.count ?? 1,
    records: records[id] ?? [],
    exercises,
    previous: prevRes.data ? toWorkout(prevRes.data as unknown as WorkoutDbRow) : null,
  };
}

/** Um treino do histórico com os recordes dele. */
export async function getWorkoutWithRecords(id: number): Promise<{ workout: WorkoutDetail; records: RecordHit[] } | null> {
  const supabase = await createClient();
  const [workout, records] = await Promise.all([getWorkout(id), fetchRecords(supabase, [id])]);
  if (!workout) return null;
  return { workout, records: records[id] ?? [] };
}

// ── Etapa 3: histórico ─────────────────────────────────────

export const WORKOUTS_PAGE = 20;

export interface WorkoutCursor {
  started_at: string;
  id: number;
}

export interface WorkoutPage {
  workouts: WorkoutDetail[];
  records: Record<number, RecordHit[]>;
  /** cursor do próximo pedaço; null = acabou */
  next: WorkoutCursor | null;
}

/** Um pedaço do histórico (do mais recente para o mais antigo), com os recordes de cada treino. */
export async function getWorkoutsPage(cursor: WorkoutCursor | null = null): Promise<WorkoutPage> {
  const supabase = await createClient();
  let q = supabase
    .from("gym_workouts")
    .select(WORKOUT_COLS)
    .order("started_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(WORKOUTS_PAGE + 1);
  if (cursor) q = q.or(`started_at.lt."${cursor.started_at}",and(started_at.eq."${cursor.started_at}",id.lt.${cursor.id})`);
  const { data, error } = await q;
  check(error);
  const rows = ((data ?? []) as unknown as WorkoutDbRow[]).map(toWorkout);
  const workouts = rows.slice(0, WORKOUTS_PAGE);
  const last = workouts[workouts.length - 1];
  return {
    workouts,
    records: await fetchRecords(supabase, workouts.map((w) => w.id)),
    next: rows.length > WORKOUTS_PAGE && last ? { started_at: last.started_at, id: last.id } : null,
  };
}

/** Treinos com início entre `from` (inclusive) e `to` (exclusive), do mais antigo para o mais recente. */
export async function getWorkoutsBetween(from: string, to: string): Promise<WorkoutDetail[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gym_workouts")
    .select(WORKOUT_COLS)
    .gte("started_at", from)
    .lt("started_at", to)
    .order("started_at")
    .order("id");
  check(error);
  return ((data ?? []) as unknown as WorkoutDbRow[]).map(toWorkout);
}

/** Resumo do mês para a faixa do Histórico: treinos, volume e recordes. */
export async function getMonthSummary(from: string, to: string): Promise<{ workouts: WorkoutDetail[]; records: number }> {
  const supabase = await createClient();
  const workouts = await getWorkoutsBetween(from, to);
  const records = await fetchRecords(supabase, workouts.map((w) => w.id));
  return { workouts, records: Object.values(records).reduce((n, r) => n + r.length, 0) };
}

export interface ExerciseSession {
  workout_id: number;
  started_at: string;
  title: string;
  sets: { weight_kg: number | null; reps: number }[];
}

/** Página do exercício: melhores por carga (com a data) e as últimas 10 vezes. */
export async function getExercisePage(exerciseId: number): Promise<{ bests: DatedSet[]; sessions: ExerciseSession[] }> {
  const supabase = await createClient();
  const [bestsRes, sessionsRes] = await Promise.all([
    supabase.rpc("gym_exercise_bests", { p_exercise_id: exerciseId }),
    supabase.rpc("gym_exercise_sessions", { p_exercise_id: exerciseId, p_limit: 10 }),
  ]);
  check(bestsRes.error);
  check(sessionsRes.error);
  const bests = ((bestsRes.data ?? []) as { weight_kg: number | string; reps: number; at: string }[]).map((b) => ({
    weight_kg: Number(b.weight_kg),
    reps: b.reps,
    at: b.at,
  }));
  const sessions = ((sessionsRes.data ?? []) as { workout_id: number; started_at: string; title: string; sets: { weight_kg: number | string | null; reps: number }[] }[]).map(
    (s) => ({ ...s, sets: s.sets.map((x) => ({ weight_kg: num(x.weight_kg), reps: x.reps })) })
  );
  return { bests, sessions };
}

/** Treinos por semana (segunda, fuso de São Paulo) e a meta semanal, para a Evolução. */
export async function getWeekCounts(): Promise<{ counts: { week_start: string; workouts: number }[]; goal: number }> {
  const supabase = await createClient();
  const [counts, settings] = await Promise.all([
    supabase.rpc("gym_week_counts"),
    supabase.from("gym_settings").select("weekly_goal").maybeSingle(),
  ]);
  check(counts.error);
  check(settings.error);
  return {
    counts: (counts.data ?? []) as { week_start: string; workouts: number }[],
    goal: settings.data?.weekly_goal ?? 5,
  };
}
