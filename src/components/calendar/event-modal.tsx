"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, GLASS_FIELD } from "@/components/immersive";
import { createEvent, updateEvent } from "@/lib/actions/calendar";
import { composeSP, spDateParts, todayISO } from "@/lib/dates";
import { EVENT_CATEGORIES, REPEAT_OPTIONS, REMINDER_OPTIONS } from "@/lib/calendar/constants";
import type { CalendarEvent, EventRepeat } from "@/types/calendar";

export function EventModal({
  editing,
  presetDate,
  onClose,
}: {
  editing: CalendarEvent | null;
  presetDate: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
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

  async function save() {
    if (!title.trim()) {
      toast.error("O título é obrigatório.");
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
      else await createEvent(payload);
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
      title={editing ? "Editar evento" : "Novo evento"}
      onClose={onClose}
      size="lg"
      footer={
        <SheetFooter
          secondary={{ label: "Cancelar", onClick: onClose }}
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
          autoFocus
          className={`${GLASS_FIELD} text-lg font-semibold`}
        />

        <div className="space-y-1.5">
          <label className="text-xs font-medium uppercase tracking-wider text-white/85">Categoria</label>
          <div className="flex flex-wrap gap-2">
            {EVENT_CATEGORIES.map((cat) => (
              <button
                key={cat.label}
                type="button"
                onClick={() => {
                  setCategory(cat.label);
                  setColor(cat.color);
                }}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors ${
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
            <label className="text-xs font-medium uppercase tracking-wider text-white/85">Início</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={GLASS_FIELD} />
            <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={GLASS_FIELD} />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase tracking-wider text-white/85">Fim</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={GLASS_FIELD} />
            <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={GLASS_FIELD} />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium uppercase tracking-wider text-white/85">Repetir</label>
          <div className="flex flex-wrap gap-2">
            {REPEAT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRepeat(opt.value)}
                className={`rounded-full px-3 py-1.5 text-sm transition-colors ${
                  repeat === opt.value ? "bg-white text-[#0B1220]" : "border border-white/15 bg-white/10 text-white/80 hover:bg-white/20"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium uppercase tracking-wider text-white/85">Lembrete</label>
          <select
            value={reminder === null ? "" : String(reminder)}
            onChange={(e) => setReminder(e.target.value === "" ? null : Number(e.target.value))}
            className={GLASS_FIELD}
          >
            {REMINDER_OPTIONS.map((opt) => (
              <option key={String(opt.value)} value={opt.value === null ? "" : String(opt.value)}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium uppercase tracking-wider text-white/85">Descrição</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Adicione uma descrição..."
            className={`${GLASS_FIELD} resize-none`}
          />
        </div>
      </div>
    </GlassSheet>
  );
}
