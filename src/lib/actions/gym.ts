"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { idParam } from "@/lib/validation/common";
import { exerciseInput, folderInput, nullableFolderId, orderInput, restSecondsInput, routineInput, workoutEditInput, workoutInput } from "@/lib/validation/gym";
import { z } from "zod";
import { getRoutine, getWorkoutsPage, type WorkoutPage } from "@/lib/data/gym";
import { duplicateRoutine } from "@/lib/gym/routine";
import { parseInput } from "@/lib/validation/parse";
import { UserError } from "@/lib/errors";

function revalidate() {
  revalidatePath("/academia", "layout");
}

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

// ── Pastas ─────────────────────────────────────────────────

export async function createFolder(raw: unknown): Promise<number> {
  const input = parseInput(folderInput, raw);
  const { supabase, userId } = await requireUser();
  const { data: last } = await supabase
    .from("gym_folders")
    .select("position")
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await supabase
    .from("gym_folders")
    .insert({ name: input.name, user_id: userId, position: (last?.position ?? -1) + 1 })
    .select("id")
    .single();
  fail(error);
  revalidate();
  return data!.id as number;
}

export async function renameFolder(id: number, raw: unknown) {
  const rowId = parseInput(idParam, id);
  const input = parseInput(folderInput, raw);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("gym_folders").update({ name: input.name }).eq("id", rowId);
  fail(error);
  revalidate();
}

/** Exclui a pasta; as fichas dela vão para "Sem pasta" (FK com on delete set null). */
export async function deleteFolder(id: number) {
  const rowId = parseInput(idParam, id);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("gym_folders").delete().eq("id", rowId);
  fail(error);
  revalidate();
}

export async function reorderFolders(ids: unknown) {
  const order = parseInput(orderInput, ids);
  const { supabase } = await requireUser();
  const results = await Promise.all(order.map((id, i) => supabase.from("gym_folders").update({ position: i }).eq("id", id)));
  fail(results.find((r) => r.error)?.error ?? null);
  revalidate();
}

// ── Fichas ─────────────────────────────────────────────────

/** Cria (sem id) ou atualiza (com id) a ficha inteira numa transação. Devolve o id. */
export async function saveRoutine(raw: unknown): Promise<number> {
  const input = parseInput(routineInput, raw);
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("gym_save_routine", { p: input });
  fail(error);
  revalidate();
  return Number(data);
}

export async function duplicateRoutineAction(id: number): Promise<number> {
  const rowId = parseInput(idParam, id);
  const routine = await getRoutine(rowId);
  if (!routine) throw new UserError("Ficha não encontrada");
  return saveRoutine(duplicateRoutine(routine));
}

export async function deleteRoutine(id: number) {
  const rowId = parseInput(idParam, id);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("gym_routines").delete().eq("id", rowId);
  fail(error);
  revalidate();
}

export async function moveRoutine(id: number, folderId: number | null) {
  const rowId = parseInput(idParam, id);
  const folder = parseInput(nullableFolderId, folderId);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("gym_routines").update({ folder_id: folder }).eq("id", rowId);
  fail(error);
  revalidate();
}

export async function reorderRoutines(ids: unknown) {
  const order = parseInput(orderInput, ids);
  const { supabase } = await requireUser();
  const results = await Promise.all(order.map((id, i) => supabase.from("gym_routines").update({ position: i }).eq("id", id)));
  fail(results.find((r) => r.error)?.error ?? null);
  revalidate();
}

// ── Exercícios do usuário ──────────────────────────────────

export async function createExercise(raw: unknown): Promise<number> {
  const input = parseInput(exerciseInput, raw);
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("gym_exercises")
    .insert({ ...input, user_id: userId })
    .select("id")
    .single();
  fail(error);
  revalidate();
  return data!.id as number;
}

export async function updateExercise(id: number, raw: unknown) {
  const rowId = parseInput(idParam, id);
  const input = parseInput(exerciseInput, raw);
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("gym_exercises").update(input).eq("id", rowId).eq("user_id", userId);
  fail(error);
  revalidate();
}

/** Tabelas que guardam referência a um exercício (a de treinos só existe a partir da etapa 2). */
const EXERCISE_REFS = ["gym_routine_exercises", "gym_workout_exercises"] as const;

/** Apaga o exercício; se ele estiver em uso numa ficha ou treino, só arquiva (o nome continua onde já está). */
export async function deleteExercise(id: number): Promise<"deleted" | "archived"> {
  const rowId = parseInput(idParam, id);
  const { supabase, userId } = await requireUser();
  let inUse = false;
  for (const table of EXERCISE_REFS) {
    const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true }).eq("exercise_id", rowId);
    if (error) {
      if (error.code === "42P01" || error.code === "PGRST205") continue; // tabela ainda não existe
      throw new Error(error.message);
    }
    if ((count ?? 0) > 0) {
      inUse = true;
      break;
    }
  }
  if (inUse) {
    const { error } = await supabase.from("gym_exercises").update({ archived: true }).eq("id", rowId).eq("user_id", userId);
    fail(error);
    revalidate();
    return "archived";
  }
  const { error } = await supabase.from("gym_exercises").delete().eq("id", rowId).eq("user_id", userId);
  fail(error);
  revalidate();
  return "deleted";
}

// ── Etapa 2: treinos ───────────────────────────────────────

/** Salva o treino concluído (idempotente pelo client_id). Devolve o id. */
export async function saveWorkout(raw: unknown): Promise<number> {
  const input = parseInput(workoutInput, raw);
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("gym_save_workout", { p: input });
  fail(error);
  revalidate();
  return Number(data);
}

export async function setRestSeconds(seconds: number) {
  const value = parseInput(restSecondsInput, seconds);
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("gym_settings").upsert({ user_id: userId, rest_seconds: value });
  fail(error);
}

// ── Etapa 3: editar e excluir treinos ──────────────────────

export async function updateWorkout(raw: unknown): Promise<number> {
  const input = parseInput(workoutEditInput, raw);
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("gym_update_workout", { p: input });
  fail(error);
  revalidate();
  return Number(data);
}

export async function deleteWorkout(id: number) {
  const rowId = parseInput(idParam, id);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("gym_workouts").delete().eq("id", rowId);
  fail(error);
  revalidate();
}

const workoutCursor = z.object({ started_at: z.string().datetime({ offset: true }), id: z.number().int().positive() });

/** "Carregar mais" do Histórico: o próximo pedaço depois do cursor. */
export async function loadMoreWorkouts(cursor: unknown): Promise<WorkoutPage> {
  await requireUser();
  const c = parseInput(workoutCursor, cursor);
  return getWorkoutsPage(c);
}

/** Meta de treinos por semana da tela Evolução. */
export async function setWeeklyGoal(goal: number) {
  const value = z.number().int().min(1).max(14).parse(goal);
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("gym_settings").upsert({ user_id: userId, weekly_goal: value });
  fail(error);
  revalidatePath("/academia/evolucao");
}
