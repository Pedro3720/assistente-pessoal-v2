import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth/user";
import { getRoutine, getWorkoutContext, type WorkoutContext } from "@/lib/data/gym";
import { WorkoutScreen } from "@/components/gym/workout/workout-screen";
import { GymLoadError } from "@/components/gym/gym-load-error";
import type { GymRoutine } from "@/types/gym";

export default async function TreinoPage({ searchParams }: { searchParams: Promise<{ ficha?: string; livre?: string }> }) {
  const [user, sp] = await Promise.all([getAuthUser(), searchParams]);
  if (!user) redirect("/login");
  const fichaId = Number(sp.ficha);
  let context: WorkoutContext;
  let routine: GymRoutine | null = null;
  try {
    [context, routine] = await Promise.all([
      getWorkoutContext(),
      Number.isInteger(fichaId) && fichaId > 0 ? getRoutine(fichaId) : Promise.resolve(null),
    ]);
  } catch (e) {
    return <GymLoadError title="Treino" message={e instanceof Error ? e.message : "Erro desconhecido"} />;
  }
  return <WorkoutScreen userId={user.id} context={context} startRoutine={routine} startFree={sp.livre === "1"} />;
}
