import { getGymExercises, getGymFolders } from "@/lib/data/gym";
import { RoutineScreen } from "@/components/gym/routine-screen";
import { GymLoadError } from "@/components/gym/gym-load-error";
import { loadErrorText } from "@/lib/load-error";

export default async function NovaFichaPage({ searchParams }: { searchParams: Promise<{ pasta?: string }> }) {
  const sp = await searchParams;
  let data;
  try {
    const [folders, exercises] = await Promise.all([getGymFolders(), getGymExercises()]);
    data = { folders, exercises };
  } catch (e) {
    return <GymLoadError title="Nova ficha" message={loadErrorText(e)} />;
  }
  const pasta = Number(sp.pasta);
  const defaultFolderId = data.folders.some((f) => f.id === pasta) ? pasta : null;
  return <RoutineScreen routine={null} folders={data.folders} exercises={data.exercises} startEditing defaultFolderId={defaultFolderId} />;
}
