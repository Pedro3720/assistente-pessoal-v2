import { z } from "zod";
import { EQUIPMENT_ORDER, MUSCLE_ORDER } from "@/lib/gym/constants";
import type { Equipment, Muscle } from "@/types/gym";

const equipment = z.enum(EQUIPMENT_ORDER as [Equipment, ...Equipment[]]);
const muscle = z.enum(MUSCLE_ORDER as [Muscle, ...Muscle[]]);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "Texto muito longo")
    .nullable()
    .default(null)
    .transform((v) => (v ? v : null));

export const folderInput = z.object({
  name: z.string().trim().min(1, "Nome obrigatório").max(60, "Nome muito longo"),
});

export const exerciseInput = z.object({
  name: z.string().trim().min(1, "Nome obrigatório").max(80, "Nome muito longo"),
  equipment,
  primary_muscle: muscle,
  secondary_muscles: z.array(muscle).max(6).default([]),
  kind: z.enum(["weight_reps", "reps"]).default("weight_reps"),
});
export type ExerciseInput = z.infer<typeof exerciseInput>;

const weight = z
  .number()
  .min(0, "Carga inválida")
  .max(999.5, "Carga muito alta")
  .refine((n) => Math.abs(Math.round(n * 100) - n * 100) < 1e-6, "No máximo 2 casas decimais")
  .nullable();

export const routineInput = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(1, "Dê um nome à ficha").max(80, "Nome muito longo"),
  notes: optionalText(1000),
  folder_id: z.number().int().positive().nullable().default(null),
  exercises: z
    .array(
      z.object({
        exercise_id: z.number().int().positive(),
        notes: optionalText(300),
        sets: z
          .array(z.object({ weight_kg: weight.default(null), reps: z.number().int().min(0).max(999).nullable().default(null) }))
          .max(20, "No máximo 20 séries por exercício"),
      })
    )
    .max(40, "No máximo 40 exercícios por ficha"),
});
export type RoutineInput = z.infer<typeof routineInput>;

export const orderInput = z.array(z.number().int().positive()).min(1).max(300);
export const nullableFolderId = z.number().int().positive().nullable();

export const workoutInput = z.object({
  client_id: z.string().uuid(),
  routine_id: z.number().int().positive().nullable(),
  title: z.string().trim().min(1, "Dê um título ao treino").max(80, "Título muito longo"),
  notes: optionalText(2000),
  started_at: z.string().datetime({ offset: true }),
  ended_at: z.string().datetime({ offset: true }),
  exercises: z
    .array(
      z.object({
        exercise_id: z.number().int().positive(),
        notes: optionalText(500),
        sets: z
          .array(z.object({ weight_kg: weight, reps: z.number().int().min(0).max(999) }))
          .min(1)
          .max(50),
      })
    )
    .min(1, "Marque pelo menos uma série")
    .max(60),
});
export type WorkoutInput = z.infer<typeof workoutInput>;

export const restSecondsInput = z.number().int().min(15).max(900);

export const workoutEditInput = workoutInput.omit({ client_id: true, routine_id: true }).extend({ id: z.number().int().positive() });
