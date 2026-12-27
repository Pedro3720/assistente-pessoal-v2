import { notFound } from "next/navigation";
import { getExercisePage, getGymExercises } from "@/lib/data/gym";
import { ExercisePageView } from "@/components/gym/history/exercise-page-view";
import { GymLoadError } from "@/components/gym/gym-load-error";
import { loadErrorText } from "@/lib/load-error";

export default async function ExercicioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const exerciseId = Number(id);
  if (!Number.isInteger(exerciseId) || exerciseId <= 0) notFound();
  let data;
  try {
    const [page, exercises] = await Promise.all([getExercisePage(exerciseId), getGymExercises()]);
    data = { page, exercises };
  } catch (e) {
    return <GymLoadError title="Exercício" message={loadErrorText(e)} />;
  }
  const exercise = data.exercises.find((e) => e.id === exerciseId);
  if (!exercise) notFound();
  return <ExercisePageView exercise={exercise} bests={data.page.bests} sessions={data.page.sessions} />;
}
