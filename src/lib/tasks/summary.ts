import type { Task } from "@/types/task";

export type TaskSummary = { pending: number; inProgress: number; overdue: number; completed: number };

/** Atrasada = não concluída e com data antes de hoje (hoje em Brasília, YYYY-MM-DD). */
export function isOverdue(t: Task, today: string): boolean {
  return t.status !== "completed" && t.due_on !== null && t.due_on < today;
}

export function taskSummary(tasks: Task[], today: string): TaskSummary {
  return {
    pending: tasks.filter((t) => t.status === "pending").length,
    inProgress: tasks.filter((t) => t.status === "in_progress").length,
    overdue: tasks.filter((t) => isOverdue(t, today)).length,
    completed: tasks.filter((t) => t.status === "completed").length,
  };
}

export function taskStatusLine(s: TaskSummary): string {
  if (s.pending === 0 && s.inProgress === 0) return "Tudo em dia";
  const p =
    s.pending > 0
      ? s.pending === 1
        ? "1 pendente"
        : `${s.pending} pendentes`
      : `${s.inProgress} em andamento`;
  if (s.overdue === 0) return p;
  return `${p}, ${s.overdue === 1 ? "1 atrasada" : `${s.overdue} atrasadas`}`;
}
