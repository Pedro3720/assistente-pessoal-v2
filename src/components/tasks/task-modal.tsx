"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { GlassSheet, SheetFooter, GLASS_FIELD } from "@/components/immersive";
import { createTask, updateTask } from "@/lib/actions/task";
import { formatTimeBR } from "@/lib/dates";
import {
  STATUS_META,
  PRIORITY_META,
  STATUS_ORDER,
  PRIORITY_ORDER,
  TASK_REMINDER_OPTIONS,
} from "@/lib/tasks/constants";
import type { Task, TaskCategory, TaskStatus, TaskPriority } from "@/types/task";

export function TaskModal({
  editing,
  categories,
  onClose,
}: {
  editing: Task | null;
  categories: TaskCategory[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [status, setStatus] = useState<TaskStatus>(editing?.status ?? "pending");
  const [priority, setPriority] = useState<TaskPriority>(editing?.priority ?? "medium");
  const [dueOn, setDueOn] = useState(editing?.due_on ?? "");
  const [dueTime, setDueTime] = useState(editing?.due_time ? formatTimeBR(editing.due_time) : "");
  const [reminder, setReminder] = useState<number | null>(editing?.reminder_minutes ?? null);
  const [categoryId, setCategoryId] = useState<number | null>(editing?.category_id ?? null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!title.trim()) {
      toast.error("O título é obrigatório.");
      return;
    }
    setSaving(true);
    const hasTime = Boolean(dueOn && dueTime);
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      status,
      priority,
      due_on: dueOn || null,
      due_time: hasTime ? dueTime : null,
      reminder_minutes: hasTime ? reminder : null,
      category_id: categoryId,
    };
    try {
      if (editing) await updateTask(editing.id, payload);
      else await createTask(payload);
      router.refresh();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <GlassSheet
      title={editing ? "Editar tarefa" : "Nova tarefa"}
      onClose={onClose}
      footer={
        <SheetFooter
          secondary={{ label: "Cancelar" }}
          primary={{
            label: saving ? "Salvando..." : editing ? "Salvar alterações" : "Criar tarefa",
            onClick: save,
            disabled: saving || !title.trim(),
          }}
        />
      }
    >
      <div className="space-y-4">
        <div className="space-y-1">
          <label className="text-sm font-medium text-white/85">Título</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            placeholder="O que precisa ser feito?"
            className={GLASS_FIELD}
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-white/85">Descrição</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Detalhes (opcional)..."
            className={cn(GLASS_FIELD, "resize-none")}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-white/85">Status</label>
          <div className="flex flex-wrap gap-2">
            {STATUS_ORDER.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  status === s ? "bg-white text-[#0B1220]" : "border border-white/15 bg-white/10 text-white/80 hover:bg-white/20"
                }`}
              >
                {STATUS_META[s].label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-white/85">Prioridade</label>
          <div className="flex flex-wrap gap-2">
            {PRIORITY_ORDER.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  priority === p ? "bg-white text-[#0B1220]" : "border border-white/15 bg-white/10 text-white/80 hover:bg-white/20"
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: PRIORITY_META[p].dot }} />
                {PRIORITY_META[p].label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-white/85">Categoria</label>
          <select
            value={categoryId ?? ""}
            onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)}
            className={GLASS_FIELD}
          >
            <option value="">Sem categoria</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-white/85">Prazo (opcional)</label>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              value={dueOn}
              onChange={(e) => {
                const v = e.target.value;
                setDueOn(v);
                if (!v) {
                  setDueTime("");
                  setReminder(null);
                }
              }}
              className={GLASS_FIELD}
            />
            <input
              type="time"
              value={dueTime}
              disabled={!dueOn}
              title={dueOn ? "Horário da tarefa" : "Escolha uma data primeiro"}
              onChange={(e) => {
                const v = e.target.value;
                setDueTime(v);
                // ao ganhar hora, já sugere 15 minutos antes; ao perder, zera
                setReminder(v ? (reminder ?? 15) : null);
              }}
              className={cn(GLASS_FIELD, "disabled:opacity-50")}
            />
          </div>
        </div>

        {dueOn && dueTime && (
          <div className="space-y-1">
            <label className="text-sm font-medium text-white/85">Lembrete</label>
            <select
              value={reminder === null ? "" : String(reminder)}
              onChange={(e) => setReminder(e.target.value === "" ? null : Number(e.target.value))}
              className={GLASS_FIELD}
            >
              {TASK_REMINDER_OPTIONS.map((opt) => (
                <option key={String(opt.value)} value={opt.value === null ? "" : String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </GlassSheet>
  );
}
