import { Link } from "next-view-transitions";
import { ArrowLeft, Trophy } from "lucide-react";
import { PageHero, HeroAction, GlassCard, GlassEmpty } from "@/components/immersive";
import { EQUIPMENT_LABEL, KIND_LABEL, MUSCLE_LABEL, formatKg } from "@/lib/gym/constants";
import { currentBests, type DatedSet } from "@/lib/gym/history";
import type { WorkoutDetail } from "@/lib/data/gym";
import type { GymExercise } from "@/types/gym";

const DATE = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });
const fmtDate = (iso: string) => DATE.format(new Date(iso));

/** Página do exercício: dados, recordes atuais e as 10 últimas vezes. */
export function ExercisePageView({ exercise, workouts }: { exercise: GymExercise; workouts: WorkoutDetail[] }) {
  const withWeight = exercise.kind === "weight_reps";
  const sets: DatedSet[] = [];
  const sessions = workouts
    .map((w) => ({ w, sets: w.exercises.filter((e) => e.exercise_id === exercise.id).flatMap((e) => e.sets) }))
    .filter((s) => s.sets.length > 0);
  for (const s of sessions) for (const set of s.sets) sets.push({ ...set, at: s.w.started_at });
  const bests = currentBests(sets);
  const setText = (s: { weight_kg: number | null; reps: number }) => (withWeight && s.weight_kg !== null ? `${formatKg(s.weight_kg)} kg × ${s.reps}` : `${s.reps} reps`);

  const meta = [
    MUSCLE_LABEL[exercise.primary_muscle],
    EQUIPMENT_LABEL[exercise.equipment],
    KIND_LABEL[exercise.kind],
    exercise.user_id ? (exercise.archived ? "Arquivado" : "Personalizado") : null,
  ].filter(Boolean);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <PageHero
        eyebrow="Exercício"
        title={exercise.name}
        status={meta.join(", ")}
        actions={<HeroAction icon={ArrowLeft} href="/academia/exercicios">Biblioteca</HeroAction>}
      />
      {exercise.secondary_muscles.length > 0 && (
        <p className="px-1 text-sm text-white/75 [text-shadow:0_2px_12px_rgb(0_0_0/0.35)]">
          Também trabalha: {exercise.secondary_muscles.map((m) => MUSCLE_LABEL[m]).join(", ")}
        </p>
      )}

      <GlassCard title="Recordes" body="padded">
        {sets.length === 0 ? (
          <p className="text-sm text-white/65">Ainda não há treinos com este exercício.</p>
        ) : withWeight ? (
          <div className="space-y-4">
            {bests.maxWeight && (
              <div className="flex items-center gap-3 rounded-2xl bg-amber-300/10 px-4 py-3">
                <Trophy className="h-6 w-6 shrink-0 text-amber-300" />
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-white/60">Maior carga</p>
                  <p className="font-display text-xl font-bold tabular-nums">{setText(bests.maxWeight)}</p>
                  <p className="text-xs text-white/55">{fmtDate(bests.maxWeight.at)}</p>
                </div>
              </div>
            )}
            {bests.byWeight.length > 0 && (
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-white/50">Melhores reps por carga</p>
                {bests.byWeight.map((s) => (
                  <div key={s.weight_kg} className="flex items-center justify-between border-b border-white/10 py-2 text-sm last:border-0">
                    <span className="font-semibold tabular-nums">{formatKg(s.weight_kg)} kg</span>
                    <span className="tabular-nums">{s.reps} reps</span>
                    <span className="text-xs text-white/55">{fmtDate(s.at)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          bests.maxReps && (
            <div className="flex items-center gap-3 rounded-2xl bg-amber-300/10 px-4 py-3">
              <Trophy className="h-6 w-6 shrink-0 text-amber-300" />
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-white/60">Mais repetições</p>
                <p className="font-display text-xl font-bold tabular-nums">{bests.maxReps.reps} reps</p>
                <p className="text-xs text-white/55">{fmtDate(bests.maxReps.at)}</p>
              </div>
            </div>
          )
        )}
      </GlassCard>

      <GlassCard title="Últimas vezes" body="padded">
        {sessions.length === 0 ? (
          <GlassEmpty lottie="/lottie/empty-gym.lottie" text="Quando você fizer este exercício num treino, ele aparece aqui." />
        ) : (
          <ul className="divide-y divide-white/10">
            {sessions.slice(0, 10).map(({ w, sets: ss }) => (
              <li key={w.id}>
                <Link href={`/academia/historico/${w.id}`} className="block rounded-xl px-1 py-2.5 hover:bg-white/5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-semibold">{w.title}</span>
                    <span className="shrink-0 text-xs text-white/55">{fmtDate(w.started_at)}</span>
                  </div>
                  <p className="mt-0.5 text-xs tabular-nums text-white/70">
                    {ss.map((s) => (withWeight && s.weight_kg !== null ? `${formatKg(s.weight_kg)} × ${s.reps}` : `${s.reps}`)).join(", ")}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </GlassCard>
    </div>
  );
}
