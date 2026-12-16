import { notFound } from "next/navigation";
import { getAllWorkouts, getGymExercises } from "@/lib/data/gym";
import { ExercisePageView } from "@/components/gym/history/exercise-page-view";
import { GymLoadError } from "@/components/gym/gym-load-error";

export default async function ExercicioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const exerciseId = Number(id);
  if (!Number.isInteger(exerciseId) || exerciseId <= 0) notFound();
  let data;
  try {
    const [workouts, exercises] = await Promise.all([getAllWorkouts(), getGymExercises()]);
    data = { workouts, exercises };
  } catch (e) {
    return <GymLoadError title="Exercício" message={e instanceof Error ? e.message : "Erro desconhecido"} />;
  }
  const exercise = data.exercises.find((e) => e.id === exerciseId);
  if (!exercise) notFound();
  return <ExercisePageView exercise={exercise} workouts={data.workouts} />;
}
