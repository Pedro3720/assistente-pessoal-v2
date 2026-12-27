import { getWorkoutSummary } from "@/lib/data/gym";
import { WorkoutDone } from "@/components/gym/workout/workout-done";
import { GymLoadError } from "@/components/gym/gym-load-error";
import { loadErrorText } from "@/lib/load-error";

export default async function TreinoConcluidoPage({ searchParams }: { searchParams: Promise<{ id?: string; pendente?: string }> }) {
  const sp = await searchParams;
  if (sp.pendente === "1") return <WorkoutDone summary={null} />;
  const id = Number(sp.id);
  let summary: Awaited<ReturnType<typeof getWorkoutSummary>> = null;
  if (Number.isInteger(id) && id > 0) {
    try {
      summary = await getWorkoutSummary(id);
    } catch (e) {
      return <GymLoadError title="Treino concluído" message={loadErrorText(e)} />;
    }
  }
  return <WorkoutDone summary={summary} />;
}
