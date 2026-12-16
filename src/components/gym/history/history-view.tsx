"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Link } from "next-view-transitions";
import { ArrowLeft, CalendarCheck, Dumbbell, Trophy, Weight } from "lucide-react";
import { PageHero, HeroAction, StatStrip, StatCard, GlassCard, GlassEmpty } from "@/components/immersive";
import { Reveal } from "@/components/effects/reveal";
import { groupByMonth, workoutCardSummary, workoutTotals } from "@/lib/gym/history";
import { formatClock } from "@/lib/gym/rest-timer";
import type { RecordHit } from "@/lib/gym/records";
import type { WorkoutPage } from "@/lib/data/gym";
import { loadMoreWorkouts } from "@/lib/actions/gym";

const DAY = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "numeric", month: "short" });
const MONTH_NAME = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", month: "long" });

export const volumeText = (kg: number) => `${kg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`;

export function HistoryView({
  initial,
  month,
  names,
}: {
  initial: WorkoutPage;
  month: { count: number; volume: number; records: number };
  names: Record<number, string>;
}) {
  const [workouts, setWorkouts] = useState(initial.workouts);
  const [records, setRecords] = useState<Record<number, RecordHit[]>>(initial.records);
  const [next, setNext] = useState(initial.next);
  const [loading, startLoading] = useTransition();
  const nameMap = new Map(Object.entries(names).map(([k, v]) => [Number(k), v]));
  const groups = groupByMonth(workouts);
  const monthName = MONTH_NAME.format(new Date());

  const loadMore = () => {
    if (!next) return;
    startLoading(async () => {
      try {
        const page = await loadMoreWorkouts(next);
        setWorkouts((w) => [...w, ...page.workouts.filter((x) => !w.some((y) => y.id === x.id))]);
        setRecords((r) => ({ ...r, ...page.records }));
        setNext(page.next);
      } catch {
        toast.error("Não foi possível carregar mais treinos.");
      }
    });
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <PageHero
        eyebrow="Academia"
        title="Histórico"
        status={workouts.length === 0 ? "Nenhum treino ainda" : `${month.count === 1 ? "1 treino" : `${month.count} treinos`} em ${monthName}`}
        actions={<HeroAction icon={ArrowLeft} href="/academia">Voltar</HeroAction>}
      />
      <Reveal>
        <StatStrip cols={3}>
          <StatCard icon={CalendarCheck} label="Treinos no mês" value={month.count} />
          <StatCard icon={Weight} label="Volume no mês" value={volumeText(month.volume)} />
          <StatCard icon={Trophy} label="Recordes no mês" value={month.records} />
        </StatStrip>
      </Reveal>

      {workouts.length === 0 ? (
        <GlassCard body="none">
          <GlassEmpty
            icon={<Dumbbell className="h-6 w-6" />}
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

      {next && (
        <button
          type="button"
          onClick={loadMore}
          disabled={loading}
          className="imm-glass flex h-11 w-full items-center justify-center rounded-full text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-60"
        >
          {loading ? "Carregando..." : "Carregar mais"}
        </button>
      )}
    </div>
  );
}
