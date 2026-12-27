import { getEventsForMonth, type EventOccurrence } from "@/lib/data/calendar";
import { getGoogleConnection } from "@/lib/data/google";
import { currentYearMonth, shiftMonth, todayISO, spDateParts } from "@/lib/dates";
import { calendarSummary, isUpcoming, weekEndISO, type CalendarSummary } from "@/lib/calendar/summary";
import { CalendarView } from "@/components/calendar/calendar-view";
import { GlassError } from "@/components/immersive";
import { loadErrorText } from "@/lib/load-error";

export default async function CalendarioPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string }>;
}) {
  const { m } = await searchParams;
  const offset = Number(m) || 0;

  const { year: cy, month: cm } = currentYearMonth();
  const { year, month } = shiftMonth(cy, cm, offset);

  let occurrences: EventOccurrence[];
  let summary: CalendarSummary;
  try {
    occurrences = await getEventsForMonth(year, month);
    const today = todayISO();
    const nowTime = spDateParts(new Date().toISOString()).time;
    const current = offset === 0 ? occurrences : await getEventsForMonth(cy, cm);
    const nm = shiftMonth(cy, cm, 1);
    const crosses = weekEndISO(today).slice(0, 7) !== today.slice(0, 7);
    const noneLeft = !current.some((o) => isUpcoming(o, today, nowTime));
    const following =
      crosses || noneLeft ? (offset === 1 ? occurrences : await getEventsForMonth(nm.year, nm.month)) : [];
    summary = calendarSummary(current, following, today, nowTime);
  } catch (e) {
    return <CalendarLoadError message={loadErrorText(e)} />;
  }

  const google = await getGoogleConnection();

  return (
    <CalendarView
      occurrences={occurrences}
      year={year}
      month={month}
      offset={offset}
      google={google}
      summary={summary}
    />
  );
}

function CalendarLoadError({ message }: { message: string }) {
  return (
    <GlassError title="Calendário" heading="Não foi possível carregar os eventos." message={message}>
      Se a tabela ainda não existe, rode{" "}
      <code className="rounded bg-white/10 px-1">supabase/migrations/20260701000001_calendar.sql</code> no SQL Editor
      do Supabase e recarregue.
    </GlassError>
  );
}
