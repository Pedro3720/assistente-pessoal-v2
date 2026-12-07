import type { EventOccurrence } from "@/lib/data/calendar";

export type CalendarSummary = {
  today: number;
  week: number;
  month: number;
  next: { title: string; date: string; time: string } | null;
};

/** Sábado da semana de `today` (semana de domingo a sábado, como a faixa do Dashboard). */
export function weekEndISO(today: string): string {
  const [y, m, d] = today.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + (6 - dt.getUTCDay()));
  return dt.toISOString().slice(0, 10);
}

/** Ocorrência ainda por vir: depois de hoje, ou hoje (dia inteiro ou horário não passou). */
export function isUpcoming(o: EventOccurrence, today: string, nowTime: string): boolean {
  return o.date > today || (o.date === today && (o.event.all_day || o.time >= nowTime));
}

/**
 * Resumo sempre "de agora": hoje, de hoje até sábado, o mês atual inteiro e o próximo evento.
 * `current` = ocorrências do mês atual; `following` = do mês seguinte (vazio se não foi preciso).
 */
export function calendarSummary(
  current: EventOccurrence[],
  following: EventOccurrence[],
  today: string,
  nowTime: string
): CalendarSummary {
  const weekEnd = weekEndISO(today);
  const all = [...current, ...following];
  const upcoming = all
    .filter((o) => isUpcoming(o, today, nowTime))
    .sort((a, b) => (a.date === b.date ? a.time.localeCompare(b.time) : a.date.localeCompare(b.date)));
  const first = upcoming[0];
  return {
    today: current.filter((o) => o.date === today).length,
    week: all.filter((o) => o.date >= today && o.date <= weekEnd).length,
    month: current.length,
    next: first ? { title: first.event.title, date: first.date, time: first.time } : null,
  };
}

export function weekLine(n: number): string {
  if (n === 0) return "Nenhum evento esta semana";
  return n === 1 ? "1 evento esta semana" : `${n} eventos esta semana`;
}
