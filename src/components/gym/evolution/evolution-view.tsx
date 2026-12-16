"use client";

import { useState, useTransition } from "react";
import { Link } from "next-view-transitions";
import { ArrowLeft, CalendarCheck, ChevronLeft, ChevronRight, Flame, Minus, Plus, Trophy } from "lucide-react";
import { toast } from "sonner";
import { PageHero, HeroAction, StatStrip, StatCard, GlassCard } from "@/components/immersive";
import { Reveal } from "@/components/effects/reveal";
import { setWeeklyGoal } from "@/lib/actions/gym";
import { addDaysISO, monthTitle, shiftMonth } from "@/lib/dates";
import { MUSCLE_LABEL, MUSCLE_ORDER, muscleColor } from "@/lib/gym/constants";
import { WEEK_SETS_MAX, WEEK_SETS_MIN, calendarMonth, setsStatus } from "@/lib/gym/stats";
import type { Muscle } from "@/types/gym";
import { cn } from "@/lib/utils";

type DayWorkout = { id: number; title: string; started_at: string };

const SHORT = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "numeric", month: "short" });
const TIME = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
const shortDate = (d: string) => SHORT.format(new Date(`${d}T12:00:00Z`)).replace(".", "");
const setsText = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const weeks = (n: number) => (n === 1 ? "1 semana" : `${n} semanas`);
const ym = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}`;

export function EvolutionView({
  week,
  currentWeek,
  today,
  year,
  month,
  sets,
  weekWorkouts,
  monthWorkouts,
  goal: initialGoal,
  thisWeek,
  streak,
}: {
  week: string;
  currentWeek: string;
  today: string;
  year: number;
  month: number;
  sets: Record<Muscle, number>;
  weekWorkouts: number;
  monthWorkouts: DayWorkout[];
  goal: number;
  thisWeek: number;
  streak: { current: number; best: number };
}) {
  const [goal, setGoal] = useState(initialGoal);
  const [saving, startSaving] = useTransition();
  const [picked, setPicked] = useState<string | null>(null);

  const href = (semana: string, mes: string) => `/academia/evolucao?semana=${semana}&mes=${mes}`;
  const mesAtual = ym(year, month);
  const prevMonth = shiftMonth(year, month, -1);
  const nextMonth = shiftMonth(year, month, 1);
  const isFutureMonth = ym(nextMonth.year, nextMonth.month) > today.slice(0, 7);

  const changeGoal = (delta: number) => {
    const next = Math.min(14, Math.max(1, goal + delta));
    if (next === goal) return;
    const before = goal;
    setGoal(next);
    startSaving(async () => {
      try {
        await setWeeklyGoal(next);
      } catch {
        setGoal(before);
        toast.error("Não foi possível salvar a meta.");
      }
    });
  };

  const max = Math.max(25, ...MUSCLE_ORDER.map((m) => sets[m]));
  const pct = (n: number) => `${(n / max) * 100}%`;
  const days = calendarMonth(year, month, monthWorkouts);
  const pickedDay = days.find((d) => d.date === picked);
  const status =
    streak.current > 0
      ? `Sequência de ${weeks(streak.current)} batendo a meta`
      : thisWeek >= goal
        ? "Meta desta semana batida"
        : `Faltam ${goal - thisWeek} ${goal - thisWeek === 1 ? "treino" : "treinos"} para a meta da semana`;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <PageHero eyebrow="Academia" title="Evolução" status={status} actions={<HeroAction icon={ArrowLeft} href="/academia">Voltar</HeroAction>} />

      <Reveal>
        <StatStrip cols={3}>
          <StatCard icon={Flame} label="Sequência" value={weeks(streak.current)} tone={streak.current > 0 ? "text-amber-200" : "text-white"} />
          <StatCard icon={CalendarCheck} label="Nesta semana" value={`${thisWeek} de ${goal}`} />
          <StatCard icon={Trophy} label="Melhor sequência" value={weeks(streak.best)} />
        </StatStrip>
      </Reveal>

      <GlassCard title="Meta semanal" body="padded">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1.5" aria-label={`${thisWeek} de ${goal} treinos nesta semana`}>
            {Array.from({ length: goal }, (_, i) => (
              <span key={i} className={cn("h-3 w-3 rounded-full", i < thisWeek ? "bg-amber-300" : "bg-white/15")} />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changeGoal(-1)}
              disabled={goal <= 1 || saving}
              aria-label="Diminuir a meta"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 disabled:opacity-40"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="min-w-[7.5rem] text-center text-sm font-semibold tabular-nums">
              {goal === 1 ? "1 treino" : `${goal} treinos`} por semana
            </span>
            <button
              type="button"
              onClick={() => changeGoal(1)}
              disabled={goal >= 14 || saving}
              aria-label="Aumentar a meta"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </GlassCard>

      <GlassCard
        title="Séries por músculo"
        headerRight={
          <div className="flex items-center gap-1 text-sm">
            <Link href={href(addDaysISO(week, -7), mesAtual)} aria-label="Semana anterior" className="rounded-full p-1.5 text-white/80 hover:bg-white/10">
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <span className="min-w-[7rem] text-center tabular-nums text-white/80">
              {week === currentWeek ? "Esta semana" : `${shortDate(week)} a ${shortDate(addDaysISO(week, 6))}`}
            </span>
            {week < currentWeek ? (
              <Link href={href(addDaysISO(week, 7), mesAtual)} aria-label="Próxima semana" className="rounded-full p-1.5 text-white/80 hover:bg-white/10">
                <ChevronRight className="h-4 w-4" />
              </Link>
            ) : (
              <span className="p-1.5 text-white/25">
                <ChevronRight className="h-4 w-4" />
              </span>
            )}
          </div>
        }
        body="padded"
      >
        <p className="mb-4 text-xs text-white/60">
          {weekWorkouts === 0 ? "Nenhum treino nesta semana. " : `${weekWorkouts === 1 ? "1 treino" : `${weekWorkouts} treinos`} na semana. `}
          A faixa clara vai de {WEEK_SETS_MIN} a {WEEK_SETS_MAX} séries, a referência para ganhar massa. Músculo de apoio conta meia série.
        </p>
        <ul className="space-y-2.5">
          {MUSCLE_ORDER.map((m) => {
            const n = sets[m];
            const st = setsStatus(n);
            return (
              <li key={m} className="grid grid-cols-[9.5rem_1fr_2.25rem] items-center gap-2.5 sm:grid-cols-[11rem_1fr_3rem] sm:gap-3">
                <span className="truncate text-[13px] text-white/85 sm:text-sm">{MUSCLE_LABEL[m]}</span>
                <div className="relative h-3 rounded-full bg-white/8">
                  <div
                    className="absolute inset-y-0 rounded-sm border-x border-dashed border-white/25 bg-white/10"
                    style={{ left: pct(WEEK_SETS_MIN), width: `calc(${pct(WEEK_SETS_MAX)} - ${pct(WEEK_SETS_MIN)})` }}
                  />
                  {n > 0 && <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: pct(n), background: muscleColor(m) }} />}
                </div>
                <span
                  className={cn(
                    "text-right text-sm font-semibold tabular-nums",
                    st === "ok" ? "text-white" : st === "low" ? "text-amber-200/90" : "text-sky-200"
                  )}
                  title={st === "low" ? "Abaixo da faixa" : st === "high" ? "Acima da faixa" : "Dentro da faixa"}
                >
                  {setsText(n)}
                </span>
              </li>
            );
          })}
        </ul>
      </GlassCard>

      <GlassCard
        title="Calendário"
        headerRight={
          <div className="flex items-center gap-1 text-sm">
            <Link href={href(week, ym(prevMonth.year, prevMonth.month))} aria-label="Mês anterior" className="rounded-full p-1.5 text-white/80 hover:bg-white/10">
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <span className="min-w-[8.5rem] text-center text-white/80">{monthTitle(year, month)}</span>
            {isFutureMonth ? (
              <span className="p-1.5 text-white/25">
                <ChevronRight className="h-4 w-4" />
              </span>
            ) : (
              <Link href={href(week, ym(nextMonth.year, nextMonth.month))} aria-label="Próximo mês" className="rounded-full p-1.5 text-white/80 hover:bg-white/10">
                <ChevronRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        }
        body="padded"
      >
        <div className="grid grid-cols-7 gap-1 text-center">
          {["S", "T", "Q", "Q", "S", "S", "D"].map((d, i) => (
            <span key={i} className="pb-1 text-xs font-semibold text-white/45">
              {d}
            </span>
          ))}
          {days.map((d) => {
            const trained = d.items.length > 0;
            const label = Number(d.date.slice(8));
            const cls = cn(
              "mx-auto flex h-10 w-10 items-center justify-center rounded-full text-sm tabular-nums transition-colors",
              !d.inMonth && "opacity-30",
              trained ? "bg-emerald-400/85 font-bold text-[#0B1220] hover:bg-emerald-300" : "text-white/75",
              d.date === today && !trained && "ring-2 ring-white/60",
              d.date === picked && "ring-2 ring-white"
            );
            if (!trained) return <span key={d.date} className={cls}>{label}</span>;
            if (d.items.length === 1)
              return (
                <Link key={d.date} href={`/academia/historico/${d.items[0]!.id}`} className={cls} aria-label={`${d.items[0]!.title}, dia ${label}`}>
                  {label}
                </Link>
              );
            return (
              <button key={d.date} type="button" onClick={() => setPicked(picked === d.date ? null : d.date)} className={cls} aria-label={`${d.items.length} treinos no dia ${label}`}>
                {label}
              </button>
            );
          })}
        </div>
        {pickedDay && pickedDay.items.length > 1 && (
          <ul className="mt-3 divide-y divide-white/10 rounded-2xl bg-white/5">
            {pickedDay.items.map((w) => (
              <li key={w.id}>
                <Link href={`/academia/historico/${w.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-white/5">
                  <span className="truncate font-semibold">{w.title}</span>
                  <span className="shrink-0 text-xs text-white/55">{TIME.format(new Date(w.started_at))}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-white/55">
          {monthWorkouts.length === 0 ? "Nenhum treino neste mês." : `${monthWorkouts.length === 1 ? "1 treino" : `${monthWorkouts.length} treinos`} neste mês. Toque no dia para abrir.`}
        </p>
      </GlassCard>
    </div>
  );
}
