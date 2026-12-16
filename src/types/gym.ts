export type Equipment =
  | "barbell"
  | "dumbbell"
  | "machine"
  | "cable"
  | "smith"
  | "plate"
  | "kettlebell"
  | "bodyweight"
  | "other";

export type Muscle =
  | "chest"
  | "lats"
  | "traps"
  | "lower_back"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "forearms"
  | "abs"
  | "quads"
  | "hamstrings"
  | "glutes"
  | "calves"
  | "adductors"
  | "abductors";

/** weight_reps: carga × repetições; reps: só repetições (peso do corpo). */
export type ExerciseKind = "weight_reps" | "reps";

export interface GymExercise {
  id: number;
  /** null = exercício da lista base (igual para todos) */
  user_id: string | null;
  name: string;
  equipment: Equipment;
  primary_muscle: Muscle;
  secondary_muscles: Muscle[];
  kind: ExerciseKind;
  archived: boolean;
}

export interface GymFolder {
  id: number;
  name: string;
  position: number;
}

export interface RoutineSet {
  weight_kg: number | null;
  reps: number | null;
}

export interface RoutineExercise {
  exercise_id: number;
  /** nota fixa do exercício na ficha (aparece em todo treino) */
  notes: string | null;
  sets: RoutineSet[];
}

export interface GymRoutine {
  id: number;
  folder_id: number | null;
  name: string;
  notes: string | null;
  position: number;
  exercises: RoutineExercise[];
}

/** Conteúdo editável de uma ficha (o que o editor manipula e o "Descartar?" compara). */
export interface RoutineDraft {
  name: string;
  notes: string;
  folder_id: number | null;
  exercises: RoutineExercise[];
}
