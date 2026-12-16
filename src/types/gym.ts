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

// ── Etapa 2: treino ao vivo ────────────────────────────────

/** [carga em kg (0 para só reps), máximo de reps já feito com essa carga] */
export type Best = [number, number];

export interface DoneSet {
  weight_kg: number | null;
  reps: number;
}

/** Resumo do passado de um exercício: a última vez (série a série) e os melhores por carga. */
export interface ExerciseHistory {
  last: DoneSet[];
  bests: Best[];
  /** início do último treino com o exercício (ISO) */
  lastAt: string;
}

export interface SetRecord {
  weight: boolean;
  reps: boolean;
}

export interface WorkoutSet {
  /** texto digitado (vazio = usa a sugestão em cinza) */
  weight: string;
  reps: string;
  done: boolean;
  pr: SetRecord | null;
}

export interface WorkoutExercise {
  key: number;
  exercise_id: number;
  kind: ExerciseKind;
  /** nota fixa da ficha */
  fixedNote: string | null;
  /** nota deste treino */
  note: string;
  /** séries da ficha (sugestão quando não há última vez) */
  plan: RoutineSet[];
  sets: WorkoutSet[];
}

export interface ActiveWorkout {
  v: 1;
  client_id: string;
  user_id: string;
  routine_id: number | null;
  /** ficha como estava ao começar (para "Atualizar a ficha?") */
  routine: RoutineDraft | null;
  title: string;
  started_at: string;
  exercises: WorkoutExercise[];
  history: Record<number, ExerciseHistory>;
  rest_seconds: number;
  /** fim do descanso em ms (Date.now), null = sem descanso correndo */
  rest_end: number | null;
  rest_total: number;
  next_key: number;
}

export interface WorkoutPayload {
  client_id: string;
  routine_id: number | null;
  title: string;
  notes: string | null;
  started_at: string;
  ended_at: string;
  exercises: { exercise_id: number; notes: string | null; sets: DoneSet[] }[];
}
