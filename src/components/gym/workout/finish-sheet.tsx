"use client";

import { useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { GlassSheet, SheetFooter, GLASS_FIELD } from "@/components/immersive";
import { formatClock } from "@/lib/gym/rest-timer";
import { recordCount, summary, undoneCount } from "@/lib/gym/workout-state";
import { cn } from "@/lib/utils";
import type { ActiveWorkout } from "@/types/gym";

/** ISO → valor de <input type="datetime-local"> no horário do aparelho. */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export const formatVolume = (kg: number) => `${kg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`;

export function FinishSheet({
  workout,
  saving,
  onSave,
  onDiscard,
  onClose,
}: {
  workout: ActiveWorkout;
  saving: boolean;
  onSave: (f: { title: string; notes: string; started_at: string; ended_at: string }) => void;
  /** descarta o treino: nada é enviado e ele não vai para o histórico */
  onDiscard: () => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(workout.title);
  const [notes, setNotes] = useState("");
  const [start, setStart] = useState(toLocalInput(workout.started_at));
  const [endedAt] = useState(() => new Date().toISOString());

  const startIso = (() => {
    const d = new Date(start);
    return Number.isNaN(d.getTime()) ? workout.started_at : d.toISOString();
  })();
  const duration = Math.max(0, (new Date(endedAt).getTime() - new Date(startIso).getTime()) / 1000);
  const sum = summary(workout);
  const undone = undoneCount(workout);
  const records = recordCount(workout);
  const startInFuture = new Date(startIso).getTime() > new Date(endedAt).getTime();

  return (
    <GlassSheet
      title="Salvar treino"
      onClose={onClose}
      footer={
        <SheetFooter
          danger={{ label: "Descartar", icon: Trash2, onClick: onDiscard }}
          secondary={{ label: "Voltar" }}
          primary={{
            label: saving ? "Salvando..." : "Salvar",
            disabled: saving || sum.sets === 0 || !title.trim() || startInFuture,
            onClick: () => onSave({ title, notes, started_at: startIso, ended_at: endedAt }),
          }}
        />
      }
    >
      <div className="space-y-4">
        <div className="space-y-1">
          <label htmlFor="wk-title" className="text-sm font-medium text-white/85">Título</label>
          <input id="wk-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className={GLASS_FIELD} />
        </div>
        <div className="space-y-1">
          <label htmlFor="wk-notes" className="text-sm font-medium text-white/85">Como foi o treino?</label>
          <textarea
            id="wk-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={2000}
            rows={3}
            placeholder="Energia, dores, o que ajustar na próxima"
            className={cn(GLASS_FIELD, "resize-none")}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="wk-start" className="text-sm font-medium text-white/85">Início</label>
          <input id="wk-start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} className={GLASS_FIELD} />
          {startInFuture && <p className="text-xs text-red-300">O início não pode ser depois do fim.</p>}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: "Duração", value: formatClock(duration) },
            { label: "Volume", value: formatVolume(sum.volume) },
            { label: "Séries", value: String(sum.sets) },
            { label: "Recordes", value: String(records) },
          ].map((it) => (
            <div key={it.label} className="rounded-2xl bg-white/[0.06] px-3 py-2.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-white/50">{it.label}</p>
              <p className="mt-0.5 font-display text-lg font-bold tabular-nums">{it.value}</p>
            </div>
          ))}
        </div>

        {sum.sets === 0 ? (
          <p className="flex items-center gap-2 rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">
            <AlertTriangle className="h-4 w-4 shrink-0" /> Marque pelo menos uma série para salvar.
          </p>
        ) : (
          undone > 0 && (
            <p className="flex items-center gap-2 rounded-xl bg-amber-400/15 px-3 py-2 text-sm text-amber-100">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {undone === 1 ? "1 série não marcada não vai ser salva." : `${undone} séries não marcadas não vão ser salvas.`}
            </p>
          )
        )}
      </div>
    </GlassSheet>
  );
}
