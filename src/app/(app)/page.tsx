import { Link } from "next-view-transitions";
import {
  Wallet, Calendar, ListChecks, CreditCard, ArrowRight, Plus, TrendingUp, TrendingDown,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getDashboardData, type DashboardData } from "@/lib/data/dashboard";
import { getProfile } from "@/lib/data/profile";
import { formatDateBR, formatTimeBR } from "@/lib/dates";
import { formatSPClock, formatSPLongDate, spHour } from "@/lib/clock";
import { PRIORITY_META } from "@/lib/tasks/constants";
import { Reveal } from "@/components/effects/reveal";
import { AnimatedNumber } from "@/components/effects/animated-number";
import { Pressable } from "@/components/effects/pressable";
import { EmptyState } from "@/components/effects/empty-state";
import { LiveClock } from "@/components/dashboard/live-clock";
import { BackgroundButton } from "@/components/appearance/background-button";

const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function weekdayOf(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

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
            <Link href="/calendario" className="inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-sm font-medium backdrop-blur-md hover:bg-white/20">
              <Plus className="h-4 w-4" /> Evento
            </Link>
            <Link href="/tarefas" className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-[#0B1220] hover:bg-white/90">
              <Plus className="h-4 w-4" /> Nova tarefa
            </Link>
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
                <span className="text-[10px] font-semibold uppercase tracking-wide text-white/60">{weekdayOf(d.date)}</span>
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
      <Reveal stagger y={0} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Pressable key={s.label} hoverScale={1}>
              <Link href={s.href} className="imm-glass flex h-full flex-col gap-4 rounded-3xl p-4 md:p-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/12">
                  <Icon className="h-4 w-4 text-white" strokeWidth={1.8} />
                </span>
                <div>
                  <AnimatedNumber
                    value={s.value}
                    currency={s.currency}
                    className={`block text-xl font-semibold leading-none tracking-tight md:text-2xl ${s.tone}`}
                  />
                  <p className="mt-1.5 text-xs text-white/65">{s.label}</p>
                </div>
              </Link>
            </Pressable>
          );
        })}
      </Reveal>

      <Reveal stagger className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* próximos eventos */}
        <div className="imm-glass overflow-hidden rounded-3xl lg:col-span-3">
          <div className="flex items-center justify-between px-5 pb-2 pt-5">
            <h2 className={TITLE} style={{ fontFamily: "var(--font-display)" }}>Próximos eventos</h2>
            <Link href="/calendario" className="flex items-center gap-1 text-xs text-white/60 hover:text-white">
              Ver todos <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-1 px-3 pb-3">
            {data.upcoming.length === 0 ? (
              <EmptyState lottie="/lottie/empty-events.lottie" className="px-6 py-10">
                <p className="text-center text-sm text-white/70">Nenhum evento próximo.</p>
              </EmptyState>
            ) : (
              data.upcoming.map((o) => (
                <div key={o.key} className="flex items-center gap-3 rounded-2xl px-2 py-2.5">
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-white/12 leading-none">
                    <span className="text-[9px] font-semibold uppercase text-white/60">{weekdayOf(o.date)}</span>
                    <span className="mt-0.5 text-base font-bold">{Number(o.date.split("-")[2])}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{o.event.title}</p>
                    <p className="mt-0.5 text-xs text-white/60">{dayLabel(o.date)} · {o.time}</p>
                  </div>
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: o.event.color }} />
                </div>
              ))
            )}
          </div>
        </div>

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
        <div className="imm-glass overflow-hidden rounded-3xl">
          <div className="flex items-center justify-between px-5 pb-2 pt-5">
            <h2 className={TITLE} style={{ fontFamily: "var(--font-display)" }}>Tarefas pendentes</h2>
            <Link href="/tarefas" className="flex items-center gap-1 text-xs text-white/60 hover:text-white">
              Ver todas <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-1 px-3 pb-3">
            {data.topTasks.length === 0 ? (
              <EmptyState lottie="/lottie/empty-tasks.lottie" className="px-6 py-10">
                <p className="text-center text-sm text-white/70">Nada pendente por aqui.</p>
              </EmptyState>
            ) : (
              data.topTasks.map((t) => {
                const overdue = t.due_on && t.due_on < data.today;
                return (
                  <Link key={t.id} href="/tarefas" className="flex items-center gap-3 rounded-2xl px-2 py-2.5 hover:bg-white/8">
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
          </div>
        </div>
      </Reveal>
    </div>
  );
}

function DashboardError({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-3xl text-white">
      <h1 className="text-3xl md:text-4xl font-extrabold leading-none tracking-tighter" style={{ fontFamily: "var(--font-display)" }}>
        Seu painel
      </h1>
      <div className="imm-glass mt-6 rounded-3xl p-6 text-sm">
        <p className="font-semibold">Não foi possível montar o painel.</p>
        <p className="mt-1 font-mono text-xs opacity-80">{message}</p>
        <p className="mt-3 text-white/80">
          O painel lê as tabelas de Finanças, Calendário e Tarefas. Verifique se as três migrações
          já foram rodadas no SQL Editor do Supabase.
        </p>
      </div>
    </div>
  );
}
