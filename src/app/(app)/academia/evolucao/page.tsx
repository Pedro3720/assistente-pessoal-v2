import { getGymExercises, getWeekCounts, getWorkoutsBetween } from "@/lib/data/gym";
import { addDaysISO, composeSP, currentYearMonth, monthBounds, todayISO } from "@/lib/dates";
import { muscleSets, parseDateParam, parseMonthParam, weekStartOf, weekStreak } from "@/lib/gym/stats";
import { EvolutionView } from "@/components/gym/evolution/evolution-view";
import { GymLoadError } from "@/components/gym/gym-load-error";
import { loadErrorText } from "@/lib/load-error";

const range = (from: string, toExclusive: string) => [composeSP(from, "00:00"), composeSP(toExclusive, "00:00")] as const;

export default async function EvolucaoPage({ searchParams }: { searchParams: Promise<{ semana?: string; mes?: string }> }) {
  const sp = await searchParams;
  const today = todayISO();
  const currentWeek = weekStartOf(today);
  const asked = parseDateParam(sp.semana);
  const week = asked && weekStartOf(asked) <= currentWeek ? weekStartOf(asked) : currentWeek;
  const { year, month } = parseMonthParam(sp.mes) ?? currentYearMonth();
  const { start, end } = monthBounds(year, month);
  let data;
  try {
    const [weekWorkouts, monthWorkouts, counts, exercises] = await Promise.all([
      getWorkoutsBetween(...range(week, addDaysISO(week, 7))),
      getWorkoutsBetween(...range(start, addDaysISO(end, 1))),
      getWeekCounts(),
      getGymExercises(),
    ]);
    data = { weekWorkouts, monthWorkouts, counts, exercises };
  } catch (e) {
    return <GymLoadError title="Evolução" message={loadErrorText(e)} />;
  }
  const info = new Map(data.exercises.map((e) => [e.id, e]));
  const sets = muscleSets(data.weekWorkouts, info);
  const streak = weekStreak(data.counts.counts, data.counts.goal, currentWeek);
  const thisWeek = data.counts.counts.find((c) => c.week_start === currentWeek)?.workouts ?? 0;
  return (
    <EvolutionView
      week={week}
      currentWeek={currentWeek}
      today={today}
      year={year}
      month={month}
      sets={sets}
      weekWorkouts={data.weekWorkouts.length}
      monthWorkouts={data.monthWorkouts.map((w) => ({ id: w.id, title: w.title, started_at: w.started_at }))}
      goal={data.counts.goal}
      thisWeek={thisWeek}
      streak={streak}
    />
  );
}
