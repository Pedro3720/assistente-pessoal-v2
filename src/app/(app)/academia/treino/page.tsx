import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth/user";
import { getRoutines, getWorkoutContext, type WorkoutContext } from "@/lib/data/gym";
import { WorkoutScreen } from "@/components/gym/workout/workout-screen";
import { GymLoadError } from "@/components/gym/gym-load-error";
import type { GymRoutine } from "@/types/gym";
import { loadErrorText } from "@/lib/load-error";

/**
 * Tela do treino. Carrega o contexto e TODAS as fichas; quem escolhe a ficha (?ficha=ID) ou o treino
 * livre (?livre=1) é o aparelho. Assim a mesma página guardada pelo service worker serve para começar
 * qualquer ficha sem internet.
 */
export default async function TreinoPage() {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  let context: WorkoutContext;
  let routines: GymRoutine[];
  try {
    [context, routines] = await Promise.all([getWorkoutContext(), getRoutines()]);
  } catch (e) {
    return <GymLoadError title="Treino" message={loadErrorText(e)} />;
  }
  return (
    <Suspense fallback={<p className="py-20 text-center text-sm text-white/60">Carregando treino...</p>}>
      <WorkoutScreen userId={user.id} context={context} routines={routines} />
    </Suspense>
  );
}
