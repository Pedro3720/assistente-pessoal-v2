import { occursOn } from "@/lib/calendar/occurs";
import { composeSP, spDateParts } from "@/lib/dates";
import type { CalendarEvent } from "@/types/calendar";
import type { Task } from "@/types/task";

export type PanelEventRow = Pick<CalendarEvent, "title" | "starts_at" | "ends_at" | "all_day" | "repeat">;
export type PanelTaskRow = Pick<Task, "title" | "priority" | "due_on">;

export interface PanelDay {
  date: string; // YYYY-MM-DD em São Paulo
  events: { title: string; start: string; end: string | null; allDay: boolean }[];
  tasks: { title: string; priority: Task["priority"]; dueOn: string | null }[];
  taskCount: number;
}

const MAX_TASKS = 4;

/** O dia do painel do celular: só o que aparece na tela. As tarefas chegam na ordem do Zênite. */
export function buildPanelDay(events: PanelEventRow[], tasks: PanelTaskRow[], today: string): PanelDay {
  const todays = events.flatMap((e) => {
    const { date, time } = spDateParts(e.starts_at);
    if (!occursOn(e.repeat, date, today)) return [];
    const start = composeSP(today, time);
    const length = e.ends_at ? new Date(e.ends_at).getTime() - new Date(e.starts_at).getTime() : 0;
    const end = length > 0 ? new Date(new Date(start).getTime() + length).toISOString() : null;
    return [{ title: e.title, start, end, allDay: e.all_day }];
  });
  todays.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.localeCompare(b.start));

  const rank = (t: PanelTaskRow) =>
    t.due_on && t.due_on < today ? 0 : t.due_on === today ? 1 : t.priority === "high" ? 2 : 3;
  const sorted = [...tasks].sort((a, b) => rank(a) - rank(b)); // sort é estável: mantém a ordem do Zênite

  return {
    date: today,
    events: todays,
    tasks: sorted.slice(0, MAX_TASKS).map((t) => ({ title: t.title, priority: t.priority, dueOn: t.due_on })),
    taskCount: tasks.length,
  };
}
