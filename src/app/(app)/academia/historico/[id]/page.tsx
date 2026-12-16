import { notFound } from "next/navigation";
import { getAllWorkouts, getGymExercises } from "@/lib/data/gym";
import { markRecords } from "@/lib/gym/history";
import { WorkoutDetailView } from "@/components/gym/history/workout-detail-view";
import { GymLoadError } from "@/components/gym/gym-load-error";

export default async function TreinoHistoricoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workoutId = Number(id);
  if (!Number.isInteger(workoutId) || workoutId <= 0) notFound();
  let data;
  try {
    const [workouts, exercises] = await Promise.all([getAllWorkouts(), getGymExercises()]);
    data = { workouts, exercises };
  } catch (e) {
    return <GymLoadError title="Treino" message={e instanceof Error ? e.message : "Erro desconhecido"} />;
  }
  const workout = data.workouts.find((w) => w.id === workoutId);
  if (!workout) notFound();
  const records = markRecords(data.workouts, new Map(data.exercises.map((e) => [e.id, e.kind])))[workoutId] ?? [];
  const info = Object.fromEntries(data.exercises.map((e) => [e.id, { name: e.name, muscle: e.primary_muscle, kind: e.kind }]));
  return <WorkoutDetailView key={workout.id} workout={workout} records={records} info={info} />;
}
