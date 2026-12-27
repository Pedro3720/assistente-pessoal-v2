import { getGymExercises, getMonthSummary, getWorkoutsPage } from "@/lib/data/gym";
import { addDaysISO, composeSP, currentYearMonth, monthBounds } from "@/lib/dates";
import { workoutTotals } from "@/lib/gym/history";
import { HistoryView } from "@/components/gym/history/history-view";
import { GymLoadError } from "@/components/gym/gym-load-error";
import { loadErrorText } from "@/lib/load-error";

export default async function HistoricoPage() {
  const { year, month } = currentYearMonth();
  const { start, end } = monthBounds(year, month);
  let data;
  try {
    const [page, monthData, exercises] = await Promise.all([
      getWorkoutsPage(),
      getMonthSummary(composeSP(start, "00:00"), composeSP(addDaysISO(end, 1), "00:00")),
      getGymExercises(),
    ]);
    data = { page, monthData, exercises };
  } catch (e) {
    return <GymLoadError title="Histórico" message={loadErrorText(e)} />;
  }
  const names = Object.fromEntries(data.exercises.map((e) => [e.id, e.name]));
  const summary = {
    count: data.monthData.workouts.length,
    volume: data.monthData.workouts.reduce((s, w) => s + workoutTotals(w).volume, 0),
    records: data.monthData.records,
  };
  return <HistoryView initial={data.page} month={summary} names={names} />;
}
