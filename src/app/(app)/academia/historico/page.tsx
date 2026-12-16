import { getAllWorkouts, getGymExercises } from "@/lib/data/gym";
import { markRecords } from "@/lib/gym/history";
import { HistoryView } from "@/components/gym/history/history-view";
import { GymLoadError } from "@/components/gym/gym-load-error";

export default async function HistoricoPage() {
  let data;
  try {
    const [workouts, exercises] = await Promise.all([getAllWorkouts(), getGymExercises()]);
    data = { workouts, exercises };
  } catch (e) {
    return <GymLoadError title="Histórico" message={e instanceof Error ? e.message : "Erro desconhecido"} />;
  }
  const kinds = new Map(data.exercises.map((e) => [e.id, e.kind]));
  const records = markRecords(data.workouts, kinds);
  const names = Object.fromEntries(data.exercises.map((e) => [e.id, e.name]));
  return <HistoryView workouts={data.workouts} records={records} names={names} />;
}
