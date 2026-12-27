"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link } from "next-view-transitions";
import { ArrowLeft, Edit3, Trash2, Trophy, X } from "lucide-react";
import { toast } from "sonner";
import { PageHero, HeroAction, GlassCard, GlassSheet, SheetFooter, GLASS_FIELD, useConfirm } from "@/components/immersive";
import { deleteWorkout, updateWorkout } from "@/lib/actions/gym";
import { formatKg } from "@/lib/gym/constants";
import { workoutTotals } from "@/lib/gym/history";
import { formatClock } from "@/lib/gym/rest-timer";
import type { RecordHit } from "@/lib/gym/records";
import type { WorkoutDetail } from "@/lib/data/gym";
import { cn } from "@/lib/utils";
import type { Equipment, ExerciseKind, Muscle } from "@/types/gym";
import { ExerciseAvatar } from "../chips";
import { NumberCell } from "../set-table";
import { volumeText } from "./history-view";
import { errorText } from "@/lib/errors";

const WHEN = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

type Info = { name: string; muscle: Muscle; kind: ExerciseKind; equipment: Equipment; secondary: Muscle[] };

export function WorkoutDetailView({
  workout,
  records,
  info,
}: {
  workout: WorkoutDetail;
  records: RecordHit[];
  info: Record<number, Info>;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const t = workoutTotals(workout);

  async function remove() {
    if (!(await confirm({ title: "Excluir este treino?", message: "Os recordes são recalculados sem ele. Não dá para desfazer.", confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      await deleteWorkout(workout.id);
      toast.success("Treino excluído");
      router.push("/academia/historico");
    } catch (e) {
      toast.error(errorText(e, "Erro ao excluir o treino"));
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <PageHero
        eyebrow={<span className="capitalize">{WHEN.format(new Date(workout.started_at))}</span>}
        title={workout.title}
        status={`${formatClock(t.seconds)}, ${volumeText(t.volume)}, ${t.sets === 1 ? "1 série" : `${t.sets} séries`}${records.length ? `, ${records.length} ${records.length === 1 ? "recorde" : "recordes"}` : ""}`}
        actions={
          <>
            <HeroAction icon={ArrowLeft} href="/academia/historico">Voltar</HeroAction>
            <HeroAction icon={Trash2} onClick={remove}>Excluir</HeroAction>
            <HeroAction icon={Edit3} variant="solid" onClick={() => setEditing(true)}>Editar</HeroAction>
          </>
        }
      />
      {workout.notes && (
        <GlassCard body="padded">
          <p className="whitespace-pre-wrap text-sm text-white/85">{workout.notes}</p>
        </GlassCard>
      )}
      {workout.exercises.map((e, ei) => {
        const inf = info[e.exercise_id];
        const withWeight = (inf?.kind ?? "weight_reps") === "weight_reps";
        return (
          <GlassCard key={ei} body="padded">
            <Link href={`/academia/exercicios/${e.exercise_id}`} className="mb-3 flex items-center gap-3 hover:opacity-90">
              <ExerciseAvatar exercise={inf ? { name: inf.name, equipment: inf.equipment, primary_muscle: inf.muscle, secondary_muscles: inf.secondary } : null} />
              <h2 className="min-w-0 flex-1 truncate font-display text-base font-bold">{inf?.name ?? "Exercício"}</h2>
            </Link>
            {e.notes && <p className="mb-3 rounded-xl bg-white/[0.06] px-3 py-2 text-sm text-white/80">{e.notes}</p>}
            <div className={cn("grid gap-2 px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/50", withWeight ? "grid-cols-[3rem_1fr_1fr]" : "grid-cols-[3rem_1fr]")}>
              <span className="text-center">Série</span>
              {withWeight && <span className="text-center">kg</span>}
              <span className="text-center">Reps</span>
            </div>
            {e.sets.map((s, i) => {
              // o mesmo exercício pode aparecer duas vezes: o selo vale para a primeira ocorrência com aquele índice
              const pr = records.some((r) => r.exercise_id === e.exercise_id && r.set === i) && workout.exercises.findIndex((x) => x.exercise_id === e.exercise_id) === ei;
              return (
                <div key={i} className={cn("grid items-center gap-2 rounded-lg px-1 py-1.5", withWeight ? "grid-cols-[3rem_1fr_1fr]" : "grid-cols-[3rem_1fr]", i % 2 === 1 && "bg-white/[0.04]")}>
                  <span className="grid place-items-center text-sm font-bold text-white/80">
                    {pr ? <Trophy className="h-4 w-4 text-amber-300" aria-label="Recorde" /> : i + 1}
                  </span>
                  {withWeight && <span className="text-center text-sm font-semibold tabular-nums">{s.weight_kg === null ? "-" : formatKg(s.weight_kg)}</span>}
                  <span className="text-center text-sm font-semibold tabular-nums">{s.reps}</span>
                </div>
              );
            })}
          </GlassCard>
        );
      })}
      {editing && <EditWorkoutSheet workout={workout} info={info} onClose={() => setEditing(false)} />}
    </div>
  );
}

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function EditWorkoutSheet({ workout, info, onClose }: { workout: WorkoutDetail; info: Record<number, Info>; onClose: () => void }) {
  const [title, setTitle] = useState(workout.title);
  const [notes, setNotes] = useState(workout.notes ?? "");
  const [start, setStart] = useState(toLocalInput(workout.started_at));
  const [minutes, setMinutes] = useState(String(Math.round((new Date(workout.ended_at).getTime() - new Date(workout.started_at).getTime()) / 60000)));
  const [exercises, setExercises] = useState(workout.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ weight_kg: s.weight_kg as number | null, reps: s.reps as number | null })) })));
  const [saving, setSaving] = useState(false);

  async function save() {
    const startDate = new Date(start);
    const mins = Number(minutes);
    if (Number.isNaN(startDate.getTime()) || !Number.isFinite(mins) || mins < 0 || mins > 24 * 60) {
      toast.error("Confira o início e a duração");
      return;
    }
    const cleaned = exercises
      .map((e) => ({
        exercise_id: e.exercise_id,
        notes: e.notes,
        sets: e.sets.filter((s) => s.reps !== null).map((s) => ({ weight_kg: (info[e.exercise_id]?.kind ?? "weight_reps") === "reps" ? null : s.weight_kg, reps: s.reps! })),
      }))
      .filter((e) => e.sets.length > 0);
    if (cleaned.length === 0) {
      toast.error("O treino precisa de pelo menos uma série");
      return;
    }
    setSaving(true);
    try {
      await updateWorkout({
        id: workout.id,
        title,
        notes: notes || null,
        started_at: startDate.toISOString(),
        ended_at: new Date(startDate.getTime() + mins * 60000).toISOString(),
        exercises: cleaned,
      });
      toast.success("Treino atualizado");
      onClose();
    } catch (e) {
      toast.error(errorText(e, "Erro ao salvar o treino"));
      setSaving(false);
    }
  }

  return (
    <GlassSheet
      title="Editar treino"
      onClose={onClose}
      size="lg"
      footer={<SheetFooter secondary={{ label: "Cancelar" }} primary={{ label: saving ? "Salvando..." : "Salvar", onClick: save, disabled: saving || !title.trim() }} />}
    >
      <div className="space-y-4">
        <div className="space-y-1">
          <label htmlFor="ew-title" className="text-sm font-medium text-white/85">Título</label>
          <input id="ew-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className={GLASS_FIELD} />
        </div>
        <div className="space-y-1">
          <label htmlFor="ew-notes" className="text-sm font-medium text-white/85">Como foi o treino?</label>
          <textarea id="ew-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} rows={2} className={cn(GLASS_FIELD, "resize-none")} />
        </div>
        <div className="grid grid-cols-[1fr_7rem] gap-2">
          <div className="space-y-1">
            <label htmlFor="ew-start" className="text-sm font-medium text-white/85">Início</label>
            <input id="ew-start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} className={GLASS_FIELD} />
          </div>
          <div className="space-y-1">
            <label htmlFor="ew-min" className="text-sm font-medium text-white/85">Minutos</label>
            <input id="ew-min" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ""))} className={GLASS_FIELD} />
          </div>
        </div>
        {exercises.map((e, ei) => {
          const withWeight = (info[e.exercise_id]?.kind ?? "weight_reps") === "weight_reps";
          return (
            <div key={ei} className="rounded-2xl bg-white/[0.05] p-3">
              <p className="mb-2 truncate text-sm font-semibold">{info[e.exercise_id]?.name ?? "Exercício"}</p>
              {e.sets.map((s, i) => (
                <div key={i} className={cn("mb-1.5 grid items-center gap-2", withWeight ? "grid-cols-[2rem_1fr_1fr_2rem]" : "grid-cols-[2rem_1fr_2rem]")}>
                  <span className="text-center text-sm font-bold text-white/70">{i + 1}</span>
                  {withWeight && (
                    <NumberCell
                      value={s.weight_kg}
                      decimals
                      label={`Carga da série ${i + 1}`}
                      placeholder="kg"
                      onChange={(v) => setExercises((list) => list.map((x, xi) => (xi === ei ? { ...x, sets: x.sets.map((y, yi) => (yi === i ? { ...y, weight_kg: v } : y)) } : x)))}
                    />
                  )}
                  <NumberCell
                    value={s.reps}
                    decimals={false}
                    label={`Repetições da série ${i + 1}`}
                    placeholder="reps"
                    onChange={(v) => setExercises((list) => list.map((x, xi) => (xi === ei ? { ...x, sets: x.sets.map((y, yi) => (yi === i ? { ...y, reps: v } : y)) } : x)))}
                  />
                  <button
                    type="button"
                    aria-label={`Remover série ${i + 1}`}
                    onClick={() => setExercises((list) => list.map((x, xi) => (xi === ei ? { ...x, sets: x.sets.filter((_, yi) => yi !== i) } : x)))}
                    className="tap-44 grid h-8 w-8 place-items-center rounded-lg text-white/50 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {e.sets.length === 0 && <p className="text-xs text-white/55">Sem séries: o exercício sai do treino ao salvar.</p>}
            </div>
          );
        })}
      </div>
    </GlassSheet>
  );
}
