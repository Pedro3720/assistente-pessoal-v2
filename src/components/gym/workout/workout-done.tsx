import { CheckCircle2, CloudOff, Trophy } from "lucide-react";
import { GlassCard, HeroAction } from "@/components/immersive";
import { formatKg } from "@/lib/gym/constants";
import { formatClock } from "@/lib/gym/rest-timer";
import type { getWorkoutSummary } from "@/lib/data/gym";

type Summary = NonNullable<Awaited<ReturnType<typeof getWorkoutSummary>>>;

const volumeLabel = (kg: number) => `${kg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`;

/** Tela final: "Bom trabalho!", número do treino, resumo e recordes. `summary` null = ficou na fila (sem internet). */
export function WorkoutDone({ summary }: { summary: Summary | null }) {
  if (!summary) {
    return (
      <div className="mx-auto w-full max-w-xl space-y-5 pt-6 text-center text-white">
        <CloudOff className="mx-auto h-14 w-14 text-white/80" />
        <h1 className="font-display text-4xl font-bold tracking-tight">Treino guardado</h1>
        <p className="text-white/75">Sem internet agora. Ele vai ser enviado sozinho quando a conexão voltar (basta abrir o Zênite).</p>
        <HeroAction variant="solid" href="/academia" keepLabel>Concluir</HeroAction>
      </div>
    );
  }
  const { workout, number, records, exercises } = summary;
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const duration = (new Date(workout.ended_at).getTime() - new Date(workout.started_at).getTime()) / 1000;
  let volume = 0;
  let sets = 0;
  for (const e of workout.exercises) for (const s of e.sets) {
    sets++;
    volume += (s.weight_kg ?? 0) * s.reps;
  }

  return (
    <div className="mx-auto w-full max-w-xl space-y-5 pt-4 text-white">
      <div className="text-center [text-shadow:0_2px_18px_rgb(0_0_0/0.35)]">
        <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-300" />
        <h1 className="mt-3 font-display text-5xl font-bold tracking-tighter">Bom trabalho!</h1>
        <p className="mt-2 text-lg font-medium text-white/90">Esse é o seu {number}º treino</p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "Duração", value: formatClock(duration) },
          { label: "Volume", value: volumeLabel(volume) },
          { label: "Séries", value: String(sets) },
        ].map((it) => (
          <div key={it.label} className="imm-glass rounded-2xl px-3 py-3 text-center">
            <p className="text-[11px] font-medium uppercase tracking-wider text-white/55">{it.label}</p>
            <p className="mt-0.5 truncate font-display text-xl font-bold tabular-nums">{it.value}</p>
          </div>
        ))}
      </div>

      <GlassCard title={records.length ? `Recordes (${records.length})` : "Recordes"} body="padded">
        {records.length === 0 ? (
          <p className="text-sm text-white/65">Nenhum recorde desta vez. Constância também conta.</p>
        ) : (
          <ul className="space-y-2">
            {records.map((r) => {
              const ex = workout.exercises.find((e) => e.exercise_id === r.exercise_id);
              const s = ex?.sets[r.set];
              return (
                <li key={`${r.exercise_id}-${r.set}`} className="flex items-center gap-3 rounded-xl bg-amber-300/10 px-3 py-2">
                  <Trophy className="h-5 w-5 shrink-0 text-amber-300" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{byId.get(r.exercise_id)?.name ?? "Exercício"}</p>
                    <p className="text-xs text-white/70">
                      {r.weight ? "Maior carga" : "Mais repetições com essa carga"}
                      {s && `: ${s.weight_kg !== null ? `${formatKg(s.weight_kg)} kg × ` : ""}${s.reps}`}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </GlassCard>

      <div className="flex justify-center gap-2">
        <HeroAction href="/academia" variant="solid" keepLabel>Concluir</HeroAction>
      </div>
    </div>
  );
}
