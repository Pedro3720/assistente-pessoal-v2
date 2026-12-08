import { Link } from "next-view-transitions";
import {
  Wallet, Calendar, ListChecks, CreditCard, Plus, TrendingUp, TrendingDown,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getDashboardData, type DashboardData } from "@/lib/data/dashboard";
import { getProfile } from "@/lib/data/profile";
import { formatDateBR, formatTimeBR } from "@/lib/dates";
import { formatSPClock, formatSPLongDate, spHour } from "@/lib/clock";
import { PRIORITY_META } from "@/lib/tasks/constants";
import { Reveal } from "@/components/effects/reveal";
import { AnimatedNumber } from "@/components/effects/animated-number";
import { HeroAction, StatStrip, StatCard, GlassCard, CardLink, ListRow, DateTile, GlassEmpty, GlassError, weekdayShort } from "@/components/immersive";
import { LiveClock } from "@/components/dashboard/live-clock";
import { BackgroundButton } from "@/components/appearance/background-button";

function nextDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

const TITLE = "text-base font-bold tracking-tight text-white";

export default async function Dashboard() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const profile = await getProfile();
  const displayName = profile?.display_name || user?.email?.split("@")[0] || "";

  let data: DashboardData;
  try {
    data = await getDashboardData();
  } catch (e) {
    return <DashboardError message={e instanceof Error ? e.message : "Erro desconhecido"} />;
  }

  const now = new Date();
  const h = spHour(now);
  const greeting = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const tomorrow = nextDay(data.today);
  const dayLabel = (date: string) =>
    date === data.today ? "Hoje" : date === tomorrow ? "Amanhã" : formatDateBR(date);

  const { income, expense, balance, invoices } = data.finance;
  const totalMov = income + expense;
  const incPct = totalMov > 0 ? (income / totalMov) * 100 : 0;
  const expPct = totalMov > 0 ? (expense / totalMov) * 100 : 0;
  const noIncome = income === 0;
  const spent = noIncome ? (expense > 0 ? 1 : 0) : Math.min(expense / income, 1);
  const R = 34;
  const C = 2 * Math.PI * R;

  const stats = [
    { label: "Saldo do mês", value: balance, currency: true, href: "/financas", icon: Wallet, tone: balance < 0 ? "text-negative" : "text-white" },
    { label: "Eventos hoje", value: data.eventsTodayCount, currency: false, href: "/calendario", icon: Calendar, tone: "text-white" },
    { label: "Tarefas pendentes", value: data.pendingCount, currency: false, href: "/tarefas", icon: ListChecks, tone: "text-white" },
    { label: "Faturas abertas", value: invoices, currency: true, href: "/financas", icon: CreditCard, tone: "text-amber-300" },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5 text-white md:space-y-6">
      <h1 className="sr-only">Seu painel</h1>

      {/* topo: data, relógio e saudação, como tela de bloqueio */}
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-4 [text-shadow:0_2px_18px_rgb(0_0_0/0.35)]">
          <div>
            <p className="text-sm font-medium text-white/85 md:text-base">{formatSPLongDate(now)}</p>
            <LiveClock
              initial={formatSPClock(now)}
              className="block text-7xl font-bold leading-none tracking-tighter md:text-[88px]"
            />
            <p className="mt-2 text-lg font-medium text-white/90 md:text-xl">
              {greeting}, {displayName}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 [text-shadow:none]">
            <HeroAction href="/calendario" icon={Plus} keepLabel>Evento</HeroAction>
            <HeroAction href="/tarefas" icon={Plus} variant="solid">Nova tarefa</HeroAction>
            <BackgroundButton />
          </div>
        </div>
      </Reveal>

      {/* semana */}
      <Reveal>
        <div className="imm-glass rounded-3xl px-3 py-3">
          <div className="grid grid-cols-7 gap-1">
            {data.week.map((d) => (
              <Link
                key={d.date}
                href="/calendario"
                aria-current={d.isToday ? "date" : undefined}
                className="flex flex-col items-center gap-1.5 rounded-2xl py-2 text-center transition-colors hover:bg-white/10"
              >
                <span className="text-[10px] font-semibold uppercase tracking-wide text-white/60">{weekdayShort(d.date)}</span>
                <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${d.isToday ? "bg-white text-[#0B1220]" : "text-white"}`}>
                  {d.day}
                </span>
                <span className={`h-1.5 w-1.5 rounded-full ${d.hasEvents ? "bg-white/80" : "bg-transparent"}`} />
              </Link>
            ))}
          </div>
        </div>
      </Reveal>

      {/* indicadores, só valores */}
      <StatStrip>
        {stats.map((s) => (
          <StatCard key={s.label} icon={s.icon} label={s.label} value={s.value} currency={s.currency} href={s.href} tone={s.tone} />
        ))}
      </StatStrip>

      <Reveal stagger className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* próximos eventos */}
        <GlassCard title="Próximos eventos" headerRight={<CardLink href="/calendario">Ver todos</CardLink>} body="list" className="lg:col-span-3">
          {data.upcoming.length === 0 ? (
            <GlassEmpty lottie="/lottie/empty-events.lottie" text="Nenhum evento próximo." />
          ) : (
            data.upcoming.map((o) => (
              <ListRow
                key={o.key}
                leading={<DateTile date={o.date} />}
                title={o.event.title}
                meta={`${dayLabel(o.date)} · ${o.time}`}
                trailing={<span className="h-2 w-2 rounded-full" style={{ backgroundColor: o.event.color }} />}
              />
            ))
          )}
        </GlassCard>

        {/* finanças do mês */}
        <div className="imm-glass flex flex-col rounded-3xl p-5 lg:col-span-2">
          <h2 className={TITLE} style={{ fontFamily: "var(--font-display)" }}>Finanças do mês</h2>
          <div className="mt-4 flex items-center gap-4">
            <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0 -rotate-90" aria-hidden>
              <circle cx="40" cy="40" r={R} fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="8" />
              <circle
                cx="40" cy="40" r={R} fill="none" stroke="var(--negative)" strokeWidth="8" strokeLinecap="round"
                strokeDasharray={C} strokeDashoffset={C * (1 - spent)}
              />
            </svg>
            <div>
              <p className={`${noIncome ? "text-lg" : "text-2xl"} font-bold leading-none`}>{noIncome ? "Sem receita" : `${Math.round(spent * 100)}%`}</p>
              <p className="mt-1 text-xs text-white/65">{noIncome ? "registrada neste mês" : "da receita já gasta"}</p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-white/70"><TrendingUp className="h-3.5 w-3.5 text-positive" /> Receitas</span>
                <AnimatedNumber value={income} currency className="font-medium" />
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                <div className="bar-grow h-1.5 rounded-full bg-positive" style={{ width: `${incPct}%` }} />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-white/70"><TrendingDown className="h-3.5 w-3.5 text-negative" /> Despesas</span>
                <AnimatedNumber value={expense} currency className="font-medium" />
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                <div className="bar-grow h-1.5 rounded-full bg-negative" style={{ width: `${expPct}%` }} />
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-white/12 pt-3">
              <span className="text-xs text-white/65">Saldo do mês</span>
              <AnimatedNumber value={balance} currency className={`text-sm font-bold ${balance < 0 ? "text-negative" : "text-positive"}`} />
            </div>
          </div>
        </div>
      </Reveal>

      {/* tarefas */}
      <Reveal>
        <GlassCard title="Tarefas pendentes" headerRight={<CardLink href="/tarefas">Ver todas</CardLink>} body="list">
            {data.topTasks.length === 0 ? (
              <GlassEmpty lottie="/lottie/empty-tasks.lottie" text="Nada pendente por aqui." />
            ) : (
              data.topTasks.map((t) => {
                const overdue = t.due_on && t.due_on < data.today;
                return (
                  <Link key={t.id} href="/tarefas" className="flex items-center gap-3 rounded-2xl px-2 py-2.5 hover:bg-white/10">
                    <span className="h-5 w-5 shrink-0 rounded-full border-2" style={{ borderColor: PRIORITY_META[t.priority].dot }} />
                    <p className="min-w-0 flex-1 truncate text-sm font-medium">{t.title}</p>
                    {t.category && (
                      <span
                        className="hidden shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium sm:flex"
                        style={{ backgroundColor: `${t.category.color}33`, color: t.category.color }}
                      >
                        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: t.category.color }} />
                        {t.category.name}
                      </span>
                    )}
                    {t.due_on && (
                      <span className={`shrink-0 text-xs ${overdue ? "font-medium text-negative" : "text-white/60"}`}>
                        {formatDateBR(t.due_on)}
                        {t.due_time ? ` · ${formatTimeBR(t.due_time)}` : ""}
                      </span>
                    )}
                  </Link>
                );
              })
            )}
        </GlassCard>
      </Reveal>
    </div>
  );
}

function DashboardError({ message }: { message: string }) {
  return (
    <GlassError title="Seu painel" heading="Não foi possível montar o painel." message={message}>
      O painel lê as tabelas de Finanças, Calendário e Tarefas. Verifique se as três migrações já foram rodadas no
      SQL Editor do Supabase.
    </GlassError>
  );
}
