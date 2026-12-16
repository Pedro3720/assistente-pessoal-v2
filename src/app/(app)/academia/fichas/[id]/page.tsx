import { notFound } from "next/navigation";
import { getGymExercises, getGymFolders, getRoutine } from "@/lib/data/gym";
import { RoutineScreen } from "@/components/gym/routine-screen";
import { GymLoadError } from "@/components/gym/gym-load-error";

export default async function FichaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ editar?: string }>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const routineId = Number(id);
  if (!Number.isInteger(routineId) || routineId <= 0) notFound();
  let data;
  try {
    const [routine, folders, exercises] = await Promise.all([getRoutine(routineId), getGymFolders(), getGymExercises()]);
    data = { routine, folders, exercises };
  } catch (e) {
    return <GymLoadError title="Ficha" message={e instanceof Error ? e.message : "Erro desconhecido"} />;
  }
  if (!data.routine) notFound();
  return (
    <RoutineScreen
      key={data.routine.id}
      routine={data.routine}
      folders={data.folders}
      exercises={data.exercises}
      startEditing={sp.editar === "1"}
    />
  );
}
