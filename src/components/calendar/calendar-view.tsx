"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft, ChevronRight, Plus, Clock, Repeat,
  Edit3, Trash2, X, CalendarDays, CalendarCheck, CalendarRange,
} from "lucide-react";
import { toast } from "sonner";
import { deleteEvent } from "@/lib/actions/calendar";
import { todayISO, formatDateBR } from "@/lib/dates";
import {
  EVENT_CATEGORIES, REPEAT_OPTIONS, MONTH_NAMES, WEEKDAY_SHORT,
} from "@/lib/calendar/constants";
import {
  PageHero, HeroAction, StatStrip, StatCard, GlassCard, PillTabs, ListRow, DateTile, SearchField,
} from "@/components/immersive";
import { BackgroundButton } from "@/components/appearance/background-button";
import { Reveal } from "@/components/effects/reveal";
import { weekLine, type CalendarSummary } from "@/lib/calendar/summary";
import { EventModal } from "./event-modal";
import { GoogleConnectButton } from "./google-connect-button";
import { GoogleImportButton } from "./google-import-button";
import type { CalendarEvent } from "@/types/calendar";
import type { EventOccurrence } from "@/lib/data/calendar";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function CalendarView({
  occurrences,
  year,
  month,
  offset,
  google,
  summary,
}: {
  occurrences: EventOccurrence[];
  year: number;
  month: number;
  offset: number;
  google: { connected: boolean; email: string | null };
  summary: CalendarSummary;
}) {
  const router = useRouter();
  const today = todayISO();

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [presetDate, setPresetDate] = useState<string | null>(null);
  const [dayPopup, setDayPopup] = useState<{ date: string; items: EventOccurrence[] } | null>(null);
  const [viewing, setViewing] = useState<EventOccurrence | null>(null);
  const searchParams = useSearchParams();
  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setEditing(null);
      setPresetDate(null);
      setModalOpen(true);
      router.replace("/calendario");
    }
  }, [searchParams, router]);

  const goMonth = (o: number) => router.push(`/calendario?m=${o}`);

  const filtered = useMemo(() => {
    let list = occurrences;
    if (catFilter) list = list.filter((o) => o.event.category === catFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (o) =>
          o.event.title.toLowerCase().includes(q) ||
          (o.event.description ?? "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [occurrences, catFilter, search]);

  const byDate = useMemo(() => {
    const m = new Map<string, EventOccurrence[]>();
    for (const o of filtered) {
      const a = m.get(o.date) ?? [];
      a.push(o);
      m.set(o.date, a);
    }
    return m;
  }, [filtered]);

  const sortedDates = useMemo(() => [...byDate.keys()].sort(), [byDate]);
  // Agenda lateral: só datas de hoje em diante (eventos passados ficam só no grid).
  const agendaDates = useMemo(() => sortedDates.filter((d) => d >= today), [sortedDates, today]);

  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  function openNew(date?: string) {
    setEditing(null);
    setPresetDate(date ?? null);
    setModalOpen(true);
  }
  function openEdit(ev: CalendarEvent) {
    setViewing(null);
    setEditing(ev);
    setPresetDate(null);
    setModalOpen(true);
  }
  async function remove(id: number) {
    if (!confirm("Excluir este evento?")) return;
    try {
      await deleteEvent(id);
      setViewing(null);
      setDayPopup(null);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }
  function clickDay(dateStr: string) {
    const items = byDate.get(dateStr) ?? [];
    if (items.length) setDayPopup({ date: dateStr, items });
    else openNew(dateStr);
  }

  const repeatLabel = (v: string) => REPEAT_OPTIONS.find((r) => r.value === v)?.label;

  return (
    <div className="mx-auto max-w-5xl space-y-5 text-white md:space-y-6">
      <Reveal>
        <PageHero
          title="Calendário"
          status={weekLine(summary.week)}
          actions={
            <>
              <GoogleConnectButton connected={google.connected} email={google.email} />
              {google.connected && <GoogleImportButton year={year} month={month} />}
              <BackgroundButton />
              <HeroAction icon={Plus} variant="solid" onClick={() => openNew()}>Novo evento</HeroAction>
            </>
          }
        />
      </Reveal>

      <StatStrip>
        <StatCard icon={CalendarCheck} label="Hoje" value={summary.today} />
        <StatCard icon={CalendarRange} label="Esta semana" value={summary.week} />
        <StatCard icon={CalendarDays} label="Este mês" value={summary.month} />
        <StatCard
          icon={Clock}
          label="Próximo evento"
          value={summary.next ? summary.next.title : "Nada marcado"}
          hint={summary.next ? `${formatDateBR(summary.next.date)} · ${summary.next.time}` : undefined}
        />
      </StatStrip>

      <SearchField value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pesquisar eventos..." aria-label="Pesquisar eventos" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <GlassCard
          className="lg:col-span-3"
          body="padded"
          title={`${MONTH_NAMES[month - 1]} ${year}`}
          headerRight={
            <div className="flex items-center gap-1.5">
              {offset !== 0 && (
                <button onClick={() => goMonth(0)} className="mr-1 text-xs text-white/70 hover:text-white">Mês atual</button>
              )}
              <button onClick={() => goMonth(offset - 1)} aria-label="Mês anterior" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"><ChevronLeft className="h-4 w-4" /></button>
              <button onClick={() => goMonth(offset + 1)} aria-label="Próximo mês" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"><ChevronRight className="h-4 w-4" /></button>
            </div>
          }
        >
          <div className="grid grid-cols-7">
            {WEEKDAY_SHORT.map((d, i) => (
              <div
                key={d}
                className={`py-2 text-center text-[11px] font-medium uppercase tracking-wide ${
                  i === 0 || i === 6 ? "text-white/35" : "text-white/60"
                }`}
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 border-t border-white/10">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`e-${i}`} className="min-h-[76px] border-b border-r border-white/10 md:min-h-[116px]" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dateStr = `${year}-${pad(month)}-${pad(day)}`;
              const dayEvents = byDate.get(dateStr) ?? [];
              const isToday = dateStr === today;
              const col = (firstWeekday + i) % 7;
              const weekend = col === 0 || col === 6;
              return (
                <button
                  key={day}
                  onClick={() => clickDay(dateStr)}
                  className={`min-w-0 min-h-[76px] border-b border-r border-white/10 p-1.5 text-left align-top transition-colors hover:bg-white/10 md:min-h-[116px] md:p-2 ${
                    weekend ? "bg-white/[0.03]" : ""
                  }`}
                >
                  <span
                    className={`num flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold md:h-8 md:w-8 md:text-base ${
                      isToday
                        ? "bg-white text-[#0B1220]"
                        : weekend
                          ? "text-white/50"
                          : "text-white"
                    }`}
                  >
                    {day}
                  </span>

                  {/* celular: pontinhos coloridos (a grade precisa do espaço para o dia) */}
                  <span className="mt-1 flex flex-wrap items-center gap-1 md:hidden">
                    {dayEvents.slice(0, 3).map((o) => (
                      <span
                        key={o.key}
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: o.event.color }}
                      />
                    ))}
                    {dayEvents.length > 3 && (
                      <span className="num text-[9px] leading-none text-white/60">
                        +{dayEvents.length - 3}
                      </span>
                    )}
                  </span>

                  {/* desktop: evento escrito, que aqui cabe.
                      Layout em bloco (não flex) de propósito: item flex com
                      `truncate` não encolhe sem min-w-0 e estoura a grade. */}
                  <span className="mt-1 hidden md:block">
                    {dayEvents.slice(0, 2).map((o) => (
                      <span
                        key={o.key}
                        onClick={(e) => {
                          e.stopPropagation();
                          setViewing(o);
                        }}
                        className="mt-0.5 block truncate rounded px-1 py-0.5 text-[10px] text-white"
                        style={{ backgroundColor: o.event.color }}
                      >
                        {o.time} {o.event.title}
                      </span>
                    ))}
                    {dayEvents.length > 2 && (
                      <span className="num mt-0.5 block text-[10px] font-medium text-white/80">
                        +{dayEvents.length - 2}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-2" title="Agenda do mês" body="list">
          <div className="px-2 pb-2">
            <PillTabs
              label="Categoria"
              value={catFilter}
              onChange={setCatFilter}
              items={[{ value: null, label: "Todas" }, ...EVENT_CATEGORIES.map((c) => ({ value: c.label, label: c.label, color: c.color }))]}
            />
          </div>
          {agendaDates.length === 0 ? (
            <p className="py-8 text-center text-sm text-white/60">
              {search || catFilter
                ? "Nenhum evento encontrado."
                : sortedDates.length > 0
                  ? "Os eventos deste mês já passaram."
                  : "Nenhum evento neste mês."}
            </p>
          ) : (
            <div className="max-h-[520px] space-y-1 overflow-y-auto">
              {agendaDates.flatMap((d) => byDate.get(d)!).map((o) => (
                <ListRow
                  key={o.key}
                  onClick={() => setViewing(o)}
                  leading={<DateTile date={o.date} />}
                  title={o.event.title}
                  meta={<>{o.time}{o.event.repeat !== "none" && <span className="ml-1 uppercase opacity-70">· {repeatLabel(o.event.repeat)}</span>}</>}
                  trailing={<span className="h-2 w-2 rounded-full" style={{ backgroundColor: o.event.color }} />}
                  trailingInteractive={false}
                />
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Popup: eventos do dia */}
      {dayPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" >
          <div className="absolute inset-0 bg-black/60" onClick={() => setDayPopup(null)} />
          <div className="relative mx-4 w-full max-w-md overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="text-lg font-semibold">{formatDateBR(dayPopup.date)}</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { const d = dayPopup.date; setDayPopup(null); openNew(d); }}
                  className="flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs text-primary-foreground hover:bg-primary/90"
                >
                  <Plus className="h-3 w-3" /> Novo
                </button>
                <button onClick={() => setDayPopup(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="max-h-[400px] space-y-2 overflow-y-auto p-4">
              {dayPopup.items.map((o) => (
                <button
                  key={o.key}
                  onClick={() => { setDayPopup(null); setViewing(o); }}
                  className="w-full rounded-xl border border-border bg-muted p-3.5 text-left transition-colors hover:bg-accent"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: o.event.color }} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{o.event.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {o.time}
                        {o.event.category ? ` · ${o.event.category}` : ""}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Popup: detalhe do evento */}
      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60" onClick={() => setViewing(null)} />
          <div className="relative mx-4 w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <button onClick={() => setViewing(null)} className="text-muted-foreground hover:text-foreground">
                <X className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2">
                <button onClick={() => openEdit(viewing.event)} className="p-1 text-muted-foreground hover:text-primary" title="Editar">
                  <Edit3 className="h-4 w-4" />
                </button>
                <button onClick={() => remove(viewing.event.id)} className="p-1 text-muted-foreground hover:text-red-500" title="Excluir">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="space-y-4 p-5">
              <div className="flex items-center gap-3">
                <div className="h-3 w-3 rounded-full" style={{ backgroundColor: viewing.event.color }} />
                <h2 className="text-lg font-semibold">{viewing.event.title}</h2>
              </div>
              <div className="space-y-3 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  <span>{formatDateBR(viewing.date)} às {viewing.time}</span>
                </div>
                {viewing.event.category && (
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: viewing.event.color }} />
                    <span>{viewing.event.category}</span>
                  </div>
                )}
                {viewing.event.repeat !== "none" && (
                  <div className="flex items-center gap-2">
                    <Repeat className="h-4 w-4" />
                    <span>{repeatLabel(viewing.event.repeat)}</span>
                  </div>
                )}
                {viewing.event.description && (
                  <div className="border-t border-border pt-2 text-foreground">
                    <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">Descrição</p>
                    <p className="text-sm">{viewing.event.description}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {modalOpen && (
        <EventModal
          editing={editing}
          presetDate={presetDate}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}
