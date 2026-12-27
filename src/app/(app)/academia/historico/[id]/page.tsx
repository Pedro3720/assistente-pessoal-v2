import { notFound } from "next/navigation";
import { getGymExercises, getWorkoutWithRecords } from "@/lib/data/gym";
import { WorkoutDetailView } from "@/components/gym/history/workout-detail-view";
import { GymLoadError } from "@/components/gym/gym-load-error";
import { loadErrorText } from "@/lib/load-error";

export default async function TreinoHistoricoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workoutId = Number(id);
  if (!Number.isInteger(workoutId) || workoutId <= 0) notFound();
  let data;
  try {
    const [found, exercises] = await Promise.all([getWorkoutWithRecords(workoutId), getGymExercises()]);
    data = { found, exercises };
  } catch (e) {
    return <GymLoadError title="Treino" message={loadErrorText(e)} />;
  }
  if (!data.found) notFound();
  const { workout, records } = data.found;
  const info = Object.fromEntries(data.exercises.map((e) => [e.id, { name: e.name, muscle: e.primary_muscle, kind: e.kind, equipment: e.equipment, secondary: e.secondary_muscles }]));
  return <WorkoutDetailView key={workout.id} workout={workout} records={records} info={info} />;
}
