import { createClient } from "@/lib/supabase/server";
import type { GymExercise, GymFolder, GymRoutine } from "@/types/gym";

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
