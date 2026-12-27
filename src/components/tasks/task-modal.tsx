"use client";

import { useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { GlassSheet, SheetFooter, GLASS_FIELD } from "@/components/immersive";
import { DateField } from "@/components/ui/date-field";
import { TimeField } from "@/components/ui/time-field";
import { SelectMenu } from "@/components/ui/select-menu";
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
import { useDraft } from "@/hooks/use-draft";
import { useDesktopAutofocus } from "@/hooks/use-desktop-autofocus";
import { errorText } from "@/lib/errors";

export function TaskModal({
  editing,
  categories,
  onClose,
}: {
  editing: Task | null;
  categories: TaskCategory[];
  onClose: () => void;
}) {
  const desktopFocus = useDesktopAutofocus();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [status, setStatus] = useState<TaskStatus>(editing?.status ?? "pending");
  const [priority, setPriority] = useState<TaskPriority>(editing?.priority ?? "medium");
  const [dueOn, setDueOn] = useState(editing?.due_on ?? "");
  const [dueTime, setDueTime] = useState(editing?.due_time ? formatTimeBR(editing.due_time) : "");
  const [reminder, setReminder] = useState<number | null>(editing?.reminder_minutes ?? null);
  const [categoryId, setCategoryId] = useState<number | null>(editing?.category_id ?? null);
  const [saving, setSaving] = useState(false);

  const draftName = editing ? `tarefa:${editing.id}` : "tarefa:nova";
  const draft = useDraft(
    draftName,
    editing ? JSON.stringify(editing) : "",
    { title, description, status, priority, dueOn, dueTime, reminder, categoryId },
    (d) => {
      if (d.title !== undefined) setTitle(d.title);
      if (d.description !== undefined) setDescription(d.description);
      if (d.status) setStatus(d.status);
      if (d.priority) setPriority(d.priority);
      if (d.dueOn !== undefined) setDueOn(d.dueOn);
      if (d.dueTime !== undefined) setDueTime(d.dueTime);
      if (d.reminder !== undefined) setReminder(d.reminder);
      if (d.categoryId !== undefined) setCategoryId(d.categoryId);
    }
  );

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
      else await createTask(payload, draft.retryKey());
      draft.done();
      onClose();
    } catch (e) {
      toast.error(errorText(e, "Erro ao salvar"));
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
          secondary={{ label: "Cancelar", draft: draftName }}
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
            autoFocus={desktopFocus}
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
          <SelectMenu
            value={categoryId === null ? "" : String(categoryId)}
            options={[
              { value: "", label: "Sem categoria" },
              ...categories.map((c) => ({ value: String(c.id), label: c.name, color: c.color })),
            ]}
            onChange={(v) => setCategoryId(v ? Number(v) : null)}
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-white/85">Prazo (opcional)</label>
          <div className="grid grid-cols-2 gap-3">
            <DateField
              value={dueOn}
              clearable
              aria-label="Data do prazo"
              onChange={(v) => {
                setDueOn(v);
                if (!v) {
                  setDueTime("");
                  setReminder(null);
                }
              }}
            />
            <TimeField
              value={dueTime}
              disabled={!dueOn}
              title={dueOn ? "Horário da tarefa" : "Escolha uma data primeiro"}
              aria-label="Horário do prazo"
              onChange={(v) => {
                setDueTime(v);
                // ao ganhar hora, já sugere 15 minutos antes; ao perder, zera
                setReminder(v ? (reminder ?? 15) : null);
              }}
            />
          </div>
        </div>

        {dueOn && dueTime && (
          <div className="space-y-1">
            <label className="text-sm font-medium text-white/85">Lembrete</label>
            <SelectMenu
              value={reminder === null ? "" : String(reminder)}
              options={TASK_REMINDER_OPTIONS.map((o) => ({
                value: o.value === null ? "" : String(o.value),
                label: o.label,
              }))}
              onChange={(v) => setReminder(v === "" ? null : Number(v))}
            />
          </div>
        )}
      </div>
    </GlassSheet>
  );
}
