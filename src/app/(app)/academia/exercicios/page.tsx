import { getGymExercises } from "@/lib/data/gym";
import { ExerciseLibraryView } from "@/components/gym/exercise-library-view";
import { GymLoadError } from "@/components/gym/gym-load-error";
import type { GymExercise } from "@/types/gym";

export default async function ExerciciosPage() {
  let exercises: GymExercise[];
  try {
    exercises = await getGymExercises();
  } catch (e) {
    return <GymLoadError title="Exercícios" message={e instanceof Error ? e.message : "Erro desconhecido"} />;
  }
  return <ExerciseLibraryView exercises={exercises} />;
}
