"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Edit3, Trash2, Check, CalendarClock, GripVertical, Tags, Bell, ListTodo, Loader, AlarmClock, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { deleteTask, setTaskStatus, reorderTasks } from "@/lib/actions/task";
import { reorderWithinFilter } from "@/lib/tasks/reorder";
import { STATUS_META, PRIORITY_META, reminderLabel } from "@/lib/tasks/constants";
import { todayISO, formatDateBR, formatTimeBR } from "@/lib/dates";
import { TaskModal } from "./task-modal";
import { TaskDetailModal } from "./task-detail-modal";
import { TaskCategoryManager } from "./task-category-manager";
import { Reveal } from "@/components/effects/reveal";
import { PageHero, HeroAction, StatStrip, StatCard, PillTabs, GlassCard, GlassEmpty, ROW, useConfirm, type Pill } from "@/components/immersive";
import { BackgroundButton } from "@/components/appearance/background-button";
import { taskSummary, taskStatusLine, isOverdue } from "@/lib/tasks/summary";
import { cn } from "@/lib/utils";
import type { Task, TaskCategory, TaskStatus } from "@/types/task";

type Filter = "all" | TaskStatus | "overdue";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "pending", label: "Pendentes" },
  { value: "in_progress", label: "Em andamento" },
  { value: "completed", label: "Concluídas" },
];

export function TasksView({ tasks, categories }: { tasks: Task[]; categories: TaskCategory[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const today = todayISO();
  const [filter, setFilter] = useState<Filter>("all");
  const [catFilter, setCatFilter] = useState<number | "all">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [detail, setDetail] = useState<Task | null>(null);
  const [order, setOrder] = useState<Task[]>(tasks);
  // ressincroniza a ordem local quando o servidor devolve outra lista (após refresh)
  const orderKey = tasks.map((t) => t.id).join(",");
  useEffect(() => setOrder(tasks), [orderKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const searchParams = useSearchParams();
  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setEditing(null);
      setModalOpen(true);
      router.replace("/tarefas");
    }
  }, [searchParams, router]);

  const catItems: Pill<number | "all">[] = [
    { value: "all", label: "Todas" },
    ...categories.map((c) => ({ value: c.id, label: c.name, color: c.color })),
  ];

  const counts = useMemo(
    () => ({
      all: tasks.length,
      pending: tasks.filter((t) => t.status === "pending").length,
      in_progress: tasks.filter((t) => t.status === "in_progress").length,
      completed: tasks.filter((t) => t.status === "completed").length,
    }),
    [tasks]
  );

  const summary = useMemo(() => taskSummary(order, today), [order, today]);
  const pick = (f: Filter) => setFilter((cur) => (cur === f ? "all" : f));

  const shown = useMemo(() => {
    let list =
      filter === "all"
        ? order
        : filter === "overdue"
          ? order.filter((t) => isOverdue(t, today))
          : order.filter((t) => t.status === filter);
    if (catFilter !== "all") list = list.filter((t) => t.category_id === catFilter);
    return list;
  }, [order, filter, catFilter, today]);

  async function toggle(t: Task) {
    const next: TaskStatus = t.status === "completed" ? "pending" : "completed";
    setOrder((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: next } : x))); // otimista
    try {
      await setTaskStatus(t.id, next);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao atualizar");
      setOrder(tasks); // reverte
      router.refresh();
    }
  }

  async function remove(id: number) {
    if (!(await confirm({ title: "Excluir esta tarefa?" }))) return;
    const snapshot = order;
    setOrder((prev) => prev.filter((x) => x.id !== id)); // otimista
    try {
      await deleteTask(id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
      setOrder(snapshot); // reverte
      router.refresh();
    }
  }

  async function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    // A lista pode estar filtrada: reordena entre os visíveis e devolve a ordem
    // global, sem tirar do lugar quem o filtro esconde.
    const next = reorderWithinFilter(order, shown, Number(active.id), Number(over.id));
    if (!next) return;
    setOrder(next); // otimista
    try {
      await reorderTasks(next.map((t) => t.id));
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao reordenar");
      setOrder(tasks); // reverte
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 text-white md:space-y-6">
      <Reveal>
        <PageHero
          title="Tarefas"
          status={taskStatusLine(summary)}
          actions={
            <>
              <HeroAction icon={Tags} onClick={() => setManageOpen(true)}>Categorias</HeroAction>
              <BackgroundButton />
              <HeroAction icon={Plus} variant="solid" onClick={() => { setEditing(null); setModalOpen(true); }}>
                Nova tarefa
              </HeroAction>
            </>
          }
        />
      </Reveal>

      <StatStrip>
        <StatCard icon={ListTodo} label="Pendentes" value={summary.pending} onClick={() => pick("pending")} active={filter === "pending"} />
        <StatCard icon={Loader} label="Em andamento" value={summary.inProgress} onClick={() => pick("in_progress")} active={filter === "in_progress"} />
        <StatCard icon={AlarmClock} label="Atrasadas" value={summary.overdue} tone={summary.overdue > 0 ? "text-red-300" : "text-white"} onClick={() => pick("overdue")} active={filter === "overdue"} />
        <StatCard icon={CheckCheck} label="Concluídas" value={summary.completed} onClick={() => pick("completed")} active={filter === "completed"} />
      </StatStrip>

      <div className="space-y-2">
        <PillTabs
          label="Situação"
          value={filter}
          onChange={(v) => setFilter(v)}
          items={FILTERS.map((f) => ({ value: f.value, label: f.label, count: counts[f.value as keyof typeof counts] }))}
        />
        {categories.length > 0 && (
          <PillTabs
            label="Categoria"
            value={catFilter}
            onChange={setCatFilter}
            items={catItems}
          />
        )}
      </div>

      {/* lista */}
      {shown.length === 0 ? (
        <GlassCard body="none">
          <GlassEmpty
            lottie="/lottie/empty-tasks.lottie"
            text="Nenhuma tarefa aqui."
            action={
              <HeroAction icon={Plus} variant="solid" onClick={() => { setEditing(null); setModalOpen(true); }}>
                Nova tarefa
              </HeroAction>
            }
          />
        </GlassCard>
      ) : (
        <GlassCard body="list">
          <DndContext id="tasks-dnd" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={shown.map((t) => t.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-1">
                {shown.map((t) => {
                  const done = t.status === "completed";
                  const overdue = isOverdue(t, today);
                  return (
                    <SortableTask
                      key={t.id}
                      t={t}
                      category={t.category_id ? catById.get(t.category_id) ?? null : null}
                      done={done}
                      overdue={overdue}
                      onToggle={() => toggle(t)}
                      onEdit={() => { setEditing(t); setModalOpen(true); }}
                      onRemove={() => remove(t.id)}
                      onOpen={() => setDetail(t)}
                    />
                  );
                })}
              </div>
            </SortableContext>
          </DndContext>
        </GlassCard>
      )}

      {detail && (
        <TaskDetailModal
          task={detail}
          category={detail.category_id ? catById.get(detail.category_id) ?? null : null}
          onClose={() => setDetail(null)}
          onToggle={() => { const t = detail; setDetail(null); toggle(t); }}
          onEdit={() => { setEditing(detail); setDetail(null); setModalOpen(true); }}
          onRemove={() => { const id = detail.id; setDetail(null); remove(id); }}
        />
      )}
      {modalOpen && <TaskModal editing={editing} categories={categories} onClose={() => setModalOpen(false)} />}
      {manageOpen && <TaskCategoryManager categories={categories} onClose={() => setManageOpen(false)} />}
    </div>
  );
}

function SortableTask({
  t,
  category,
  done,
  overdue,
  onToggle,
  onEdit,
  onRemove,
  onOpen,
}: {
  t: Task;
  category: TaskCategory | null;
  done: boolean;
  overdue: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onOpen: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: t.id,
  });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      role="button"
      tabIndex={0}
      title="Ver detalhes"
      className={cn(ROW, "cursor-pointer items-start px-3 py-3")}
    >
      <button
        type="button"
        onClick={(e) => e.stopPropagation()}
        className="mt-0.5 cursor-grab touch-none text-white/40 hover:text-white active:cursor-grabbing"
        {...attributes}
        {...listeners}
        title="Arrastar para reordenar"
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
          done ? "border-emerald-500 bg-emerald-500 text-white" : "border-white/40 hover:border-white"
        }`}
        title={done ? "Reabrir" : "Concluir"}
      >
        {done && <Check className="h-3 w-3" />}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: PRIORITY_META[t.priority].dot }} title={`Prioridade ${PRIORITY_META[t.priority].label}`} />
          <h3 className={`line-clamp-2 text-sm font-medium ${done ? "text-white/50 line-through" : "text-white"}`}>
            {t.title}
          </h3>
        </div>
        {t.description && <p className="mt-0.5 line-clamp-2 text-xs text-white/60">{t.description}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_META[t.status].color}`}>
            {STATUS_META[t.status].label}
          </span>
          <span className={`text-[11px] font-medium ${PRIORITY_META[t.priority].text}`}>
            {PRIORITY_META[t.priority].label}
          </span>
          {category && (
            <span
              className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
              style={{ backgroundColor: `${category.color}22`, color: category.color }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: category.color }} />
              {category.name}
            </span>
          )}
          {t.due_on && (
            <span className={`flex items-center gap-1 text-[11px] ${overdue ? "font-medium text-red-300" : "text-white/60"}`}>
              <CalendarClock className="h-3 w-3" />
              <span className="num">
                {formatDateBR(t.due_on)}
                {t.due_time ? ` · ${formatTimeBR(t.due_time)}` : ""}
              </span>
              {overdue ? " · atrasada" : ""}
            </span>
          )}
          {t.reminder_minutes !== null && (
            <span className="flex items-center text-white/60" title={reminderLabel(t.reminder_minutes)}>
              <Bell className="h-3 w-3" />
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button onClick={(e) => { e.stopPropagation(); onEdit(); }} className="rounded-lg p-2 text-white/60 hover:bg-white/10">
          <Edit3 className="h-4 w-4" />
        </button>
        <button onClick={(e) => { e.stopPropagation(); onRemove(); }} className="rounded-lg p-2 text-white/60 hover:bg-white/10">
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
