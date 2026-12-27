import { getTasks, getTaskCategories } from "@/lib/data/task";
import { GlassError } from "@/components/immersive";
import { TasksView } from "@/components/tasks/tasks-view";
import type { Task, TaskCategory } from "@/types/task";
import { loadErrorText } from "@/lib/load-error";

export default async function TarefasPage() {
  let tasks: Task[];
  let categories: TaskCategory[];
  try {
    [tasks, categories] = await Promise.all([getTasks(), getTaskCategories()]);
  } catch (e) {
    return <TasksLoadError message={loadErrorText(e)} />;
  }

  return <TasksView tasks={tasks} categories={categories} />;
}

function TasksLoadError({ message }: { message: string }) {
  return (
    <GlassError title="Tarefas" heading="Não foi possível carregar as tarefas." message={message}>
      Se a tabela ainda não existe, rode{" "}
      <code className="rounded bg-white/10 px-1">supabase/migrations/20260701000002_tasks.sql</code> no SQL Editor do
      Supabase e recarregue.
    </GlassError>
  );
}
