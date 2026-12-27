import { getGymHome } from "@/lib/data/gym";
import { GymHome } from "@/components/gym/gym-home";
import { GymLoadError } from "@/components/gym/gym-load-error";
import { loadErrorText } from "@/lib/load-error";

export default async function AcademiaPage() {
  let data: Awaited<ReturnType<typeof getGymHome>>;
  try {
    data = await getGymHome();
  } catch (e) {
    return <GymLoadError message={loadErrorText(e)} />;
  }
  return <GymHome folders={data.folders} routines={data.routines} exercises={data.exercises} />;
}
