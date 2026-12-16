"use client";

import { useState } from "react";
import { Link } from "next-view-transitions";
import { ArrowLeft, CalendarCheck, Dumbbell, Trophy, Weight } from "lucide-react";
import { PageHero, HeroAction, StatStrip, StatCard, GlassCard, GlassEmpty } from "@/components/immersive";
import { Reveal } from "@/components/effects/reveal";
import { groupByMonth, workoutCardSummary, workoutTotals } from "@/lib/gym/history";
import { formatClock } from "@/lib/gym/rest-timer";
import type { RecordHit } from "@/lib/gym/records";
import type { WorkoutDetail } from "@/lib/data/gym";

const PAGE = 20;
const DAY = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "numeric", month: "short" });
const MONTH = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" });
const MONTH_NAME = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", month: "long" });

export const volumeText = (kg: number) => `${kg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`;

export function HistoryView({
  workouts,
  records,
  names,
}: {
  workouts: WorkoutDetail[];
  records: Record<number, RecordHit[]>;
  names: Record<number, string>;
}) {
  const [shown, setShown] = useState(PAGE);
  const nameMap = new Map(Object.entries(names).map(([k, v]) => [Number(k), v]));
  const thisMonth = MONTH.format(new Date());
  const monthItems = workouts.filter((w) => MONTH.format(new Date(w.started_at)) === thisMonth);
  const monthVolume = monthItems.reduce((s, w) => s + workoutTotals(w).volume, 0);
  const monthRecords = monthItems.reduce((s, w) => s + (records[w.id]?.length ?? 0), 0);
  const groups = groupByMonth(workouts.slice(0, shown));
  const monthName = MONTH_NAME.format(new Date());

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <PageHero
        eyebrow="Academia"
        title="Histórico"
        status={workouts.length === 0 ? "Nenhum treino ainda" : `${monthItems.length === 1 ? "1 treino" : `${monthItems.length} treinos`} em ${monthName}`}
        actions={<HeroAction icon={ArrowLeft} href="/academia">Voltar</HeroAction>}
      />
      <Reveal>
        <StatStrip cols={3}>
          <StatCard icon={CalendarCheck} label="Treinos no mês" value={monthItems.length} />
          <StatCard icon={Weight} label="Volume no mês" value={volumeText(monthVolume)} />
          <StatCard icon={Trophy} label="Recordes no mês" value={monthRecords} />
        </StatStrip>
      </Reveal>

      {workouts.length === 0 ? (
        <GlassCard body="none">
          <GlassEmpty
            lottie="/lottie/empty-gym.lottie"
            text="Os treinos que você concluir aparecem aqui."
            action={<HeroAction icon={Dumbbell} variant="solid" href="/academia" keepLabel>Começar um treino</HeroAction>}
          />
        </GlassCard>
      ) : (
        groups.map((g) => (
          <section key={g.key} className="space-y-2">
            <h2 className="px-1 font-display text-lg font-bold capitalize text-white [text-shadow:0_2px_12px_rgb(0_0_0/0.35)]">{g.label}</h2>
            {g.items.map((w) => {
              const t = workoutTotals(w);
              const recs = records[w.id]?.length ?? 0;
              return (
                <Link key={w.id} href={`/academia/historico/${w.id}`} className="imm-glass block rounded-3xl p-4 text-white transition-colors hover:bg-white/15">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold">{w.title}</p>
                      <p className="text-xs capitalize text-white/60">{DAY.format(new Date(w.started_at))}</p>
                    </div>
                    {recs > 0 && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-300/15 px-2 py-0.5 text-xs font-semibold text-amber-200">
                        <Trophy className="h-3.5 w-3.5" /> {recs}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-white/75">
                    <span>{formatClock(t.seconds)}</span>
                    <span>{volumeText(t.volume)}</span>
                    <span>{t.sets === 1 ? "1 série" : `${t.sets} séries`}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs text-white/55">{workoutCardSummary(w, nameMap)}</p>
                </Link>
              );
            })}
          </section>
        ))
      )}

      {shown < workouts.length && (
        <button
          type="button"
          onClick={() => setShown((n) => n + PAGE)}
          className="imm-glass flex h-11 w-full items-center justify-center rounded-full text-sm font-semibold text-white hover:bg-white/15"
        >
          Carregar mais
        </button>
      )}
    </div>
  );
}
