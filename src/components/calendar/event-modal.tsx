"use client";

import { useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { GlassSheet, SheetFooter, GLASS_FIELD } from "@/components/immersive";
import { DateField } from "@/components/ui/date-field";
import { TimeField } from "@/components/ui/time-field";
import { SelectMenu } from "@/components/ui/select-menu";
import { createEvent, updateEvent } from "@/lib/actions/calendar";
import { composeSP, spDateParts, todayISO } from "@/lib/dates";
import { EVENT_CATEGORIES, REPEAT_OPTIONS, REMINDER_OPTIONS } from "@/lib/calendar/constants";
import type { CalendarEvent, EventRepeat } from "@/types/calendar";
import { useDraft } from "@/hooks/use-draft";
import { useDesktopAutofocus } from "@/hooks/use-desktop-autofocus";
import { errorText } from "@/lib/errors";

export function EventModal({
  editing,
  presetDate,
  onClose,
}: {
  editing: CalendarEvent | null;
  presetDate: string | null;
  onClose: () => void;
}) {
  const desktopFocus = useDesktopAutofocus();
  const start = editing ? spDateParts(editing.starts_at) : { date: presetDate ?? todayISO(), time: "12:00" };
  const end = editing?.ends_at ? spDateParts(editing.ends_at) : { date: start.date, time: "13:00" };

  const [title, setTitle] = useState(editing?.title ?? "");
  const [category, setCategory] = useState(editing?.category ?? "Trabalho");
  const [color, setColor] = useState(editing?.color ?? "#3b82f6");
  const [startDate, setStartDate] = useState(start.date);
  const [startTime, setStartTime] = useState(start.time);
  const [endDate, setEndDate] = useState(end.date);
  const [endTime, setEndTime] = useState(end.time);
  const [repeat, setRepeat] = useState<EventRepeat>(editing?.repeat ?? "none");
  const [reminder, setReminder] = useState<number | null>(editing?.reminder_minutes ?? 15);
  const [description, setDescription] = useState(editing?.description ?? "");
  const [saving, setSaving] = useState(false);

  const draftName = editing ? `evento:${editing.id}` : "evento:novo";
  const draft = useDraft(
    draftName,
    editing ? JSON.stringify(editing) : "",
    { title, category, color, startDate, startTime, endDate, endTime, repeat, reminder, description },
    (d) => {
      if (d.title !== undefined) setTitle(d.title);
      if (d.category) setCategory(d.category);
      if (d.color) setColor(d.color);
      if (d.startDate) setStartDate(d.startDate);
      if (d.startTime !== undefined) setStartTime(d.startTime);
      if (d.endDate) setEndDate(d.endDate);
      if (d.endTime !== undefined) setEndTime(d.endTime);
      if (d.repeat) setRepeat(d.repeat);
      if (d.reminder !== undefined) setReminder(d.reminder);
      if (d.description !== undefined) setDescription(d.description);
    }
  );

  async function save() {
    if (!title.trim()) {
      toast.error("O título é obrigatório.");
      return;
    }
    if (!startTime || !endTime) {
      toast.error("Informe a hora de início e de fim.");
      return;
    }
    setSaving(true);
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      starts_at: composeSP(startDate, startTime),
      ends_at: composeSP(endDate, endTime),
      all_day: false,
      color,
      category,
      repeat,
      reminder_minutes: reminder,
    };
    try {
      if (editing) await updateEvent(editing.id, payload);
      else await createEvent(payload, draft.retryKey());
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
      title={editing ? "Editar evento" : "Novo evento"}
      onClose={onClose}
      size="lg"
      footer={
        <SheetFooter
          secondary={{ label: "Cancelar", draft: draftName }}
          primary={{
            label: saving ? "Salvando..." : editing ? "Atualizar" : "Salvar",
            onClick: save,
            disabled: saving || !title.trim(),
          }}
        />
      }
    >
      <div className="space-y-5">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Nome do evento"
          autoFocus={desktopFocus}
          className={cn(GLASS_FIELD, "text-lg font-semibold")}
        />

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-white/85">Categoria</label>
          <div className="flex flex-wrap gap-2">
            {EVENT_CATEGORIES.map((cat) => (
              <button
                key={cat.label}
                type="button"
                onClick={() => {
                  setCategory(cat.label);
                  setColor(cat.color);
                }}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  category === cat.label ? "bg-white text-[#0B1220]" : "border border-white/15 bg-white/10 text-white/80 hover:bg-white/20"
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.color }} />
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-white/85">Início</label>
            <DateField value={startDate} onChange={setStartDate} aria-label="Data de início" />
            <TimeField value={startTime} onChange={setStartTime} aria-label="Hora de início" />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-white/85">Fim</label>
            <DateField value={endDate} onChange={setEndDate} aria-label="Data de fim" />
            <TimeField value={endTime} onChange={setEndTime} aria-label="Hora de fim" />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-white/85">Repetir</label>
          <div className="flex flex-wrap gap-2">
            {REPEAT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRepeat(opt.value)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  repeat === opt.value ? "bg-white text-[#0B1220]" : "border border-white/15 bg-white/10 text-white/80 hover:bg-white/20"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-white/85">Lembrete</label>
          <SelectMenu
            value={reminder === null ? "" : String(reminder)}
            options={REMINDER_OPTIONS.map((o) => ({ value: o.value === null ? "" : String(o.value), label: o.label }))}
            onChange={(v) => setReminder(v === "" ? null : Number(v))}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium text-white/85">Descrição</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Adicione uma descrição..."
            className={cn(GLASS_FIELD, "resize-none")}
          />
        </div>
      </div>
    </GlassSheet>
  );
}
