import type { Equipment, ExerciseKind, Muscle } from "@/types/gym";

export const EQUIPMENT_ORDER: Equipment[] = [
  "barbell",
  "dumbbell",
  "machine",
  "cable",
  "smith",
  "plate",
  "kettlebell",
  "bodyweight",
  "other",
];

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: "Barra",
  dumbbell: "Halter",
  machine: "Máquina",
  cable: "Polia",
  smith: "Smith",
  plate: "Anilha",
  kettlebell: "Kettlebell",
  bodyweight: "Peso do corpo",
  other: "Outro",
};

export const MUSCLE_ORDER: Muscle[] = [
  "chest",
  "lats",
  "traps",
  "lower_back",
  "shoulders",
  "biceps",
  "triceps",
  "forearms",
  "abs",
  "quads",
  "hamstrings",
  "glutes",
  "calves",
  "adductors",
  "abductors",
];

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: "Peito",
  lats: "Dorsais",
  traps: "Trapézio",
  lower_back: "Lombar",
  shoulders: "Ombros",
  biceps: "Bíceps",
  triceps: "Tríceps",
  forearms: "Antebraços",
  abs: "Abdômen",
  quads: "Quadríceps",
  hamstrings: "Posteriores de coxa",
  glutes: "Glúteos",
  calves: "Panturrilhas",
  adductors: "Adutores",
  abductors: "Abdutores",
};

export const KIND_LABEL: Record<ExerciseKind, string> = {
  weight_reps: "Carga × repetições",
  reps: "Só repetições",
};

/** Formata kg sem zeros à toa: 22 → "22", 22.5 → "22,5". */
export function formatKg(n: number | null | undefined): string {
  if (n === null || n === undefined) return "";
  return Number.isInteger(n) ? String(n) : String(n).replace(".", ",");
}
