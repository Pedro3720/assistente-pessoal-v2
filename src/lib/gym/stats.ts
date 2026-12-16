import type { Muscle } from "@/types/gym";
import { addDaysISO, spDateParts } from "@/lib/dates";
import { MUSCLE_ORDER } from "./constants";

/** Faixa de séries por semana usada como referência para hipertrofia. */
export const WEEK_SETS_MIN = 10;
export const WEEK_SETS_MAX = 20;

type WorkoutSets = { exercises: { exercise_id: number; sets: unknown[] }[] };
type MuscleInfo = { primary_muscle: Muscle; secondary_muscles: Muscle[] };

/** Séries feitas por músculo: 1 para o principal e 0,5 para cada músculo de apoio. */
export function muscleSets(workouts: WorkoutSets[], info: Map<number, MuscleInfo>): Record<Muscle, number> {
  const out = Object.fromEntries(MUSCLE_ORDER.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const w of workouts)
    for (const e of w.exercises) {
      const ex = info.get(e.exercise_id);
      if (!ex) continue;
      const n = e.sets.length;
      out[ex.primary_muscle] += n;
      for (const m of ex.secondary_muscles) if (m !== ex.primary_muscle) out[m] += n / 2;
    }
  return out;
}

export type SetsStatus = "low" | "ok" | "high";

export function setsStatus(n: number): SetsStatus {
  if (n < WEEK_SETS_MIN) return "low";
  if (n > WEEK_SETS_MAX) return "high";
  return "ok";
}

/** Segunda-feira da semana de uma data 'YYYY-MM-DD'. */
export function weekStartOf(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay(); // 0 = domingo
  return addDaysISO(date, -((weekday + 6) % 7));
}

/** Data (São Paulo) de um instante ISO. */
export const spDate = (iso: string) => spDateParts(iso).date;

/**
 * Sequência de semanas batendo a meta. A semana atual entra se já bateu; se ainda não bateu, não quebra
 * (a contagem começa na semana anterior). `best` é a maior sequência de todo o histórico.
 */
export function weekStreak(
  counts: { week_start: string; workouts: number }[],
  goal: number,
  currentWeek: string
): { current: number; best: number } {
  const byWeek = new Map(counts.map((c) => [c.week_start, c.workouts]));
  const hit = (wk: string) => (byWeek.get(wk) ?? 0) >= goal;
  let current = 0;
  let wk = hit(currentWeek) ? currentWeek : addDaysISO(currentWeek, -7);
  while (hit(wk)) {
    current++;
    wk = addDaysISO(wk, -7);
  }
  let best = current;
  const weeks = [...byWeek.keys()].filter(hit).sort();
  let run = 0;
  let prev: string | null = null;
  for (const w of weeks) {
    run = prev && addDaysISO(prev, 7) === w ? run + 1 : 1;
    best = Math.max(best, run);
    prev = w;
  }
  return { current, best };
}

export interface CalendarDay<T> {
  date: string;
  inMonth: boolean;
  items: T[];
}

/** Grade do mês começando na segunda (5 ou 6 semanas), com os treinos de cada dia (data de São Paulo). */
export function calendarMonth<T extends { started_at: string }>(year: number, month: number, items: T[]): CalendarDay<T>[] {
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const start = weekStartOf(first);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const last = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  const byDate = new Map<string, T[]>();
  for (const it of items) {
    const d = spDate(it.started_at);
    byDate.set(d, [...(byDate.get(d) ?? []), it]);
  }
  const days: CalendarDay<T>[] = [];
  for (let d = start; d <= last || days.length % 7 !== 0; d = addDaysISO(d, 1)) {
    days.push({ date: d, inMonth: d.slice(0, 7) === first.slice(0, 7), items: byDate.get(d) ?? [] });
  }
  return days;
}

/** "AAAA-MM-DD" válido, senão null. */
export function parseDateParam(v: string | undefined): string | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const [y, m, d] = v.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d ? v : null;
}

/** "AAAA-MM" válido, senão null. */
export function parseMonthParam(v: string | undefined): { year: number; month: number } | null {
  if (!v || !/^\d{4}-\d{2}$/.test(v)) return null;
  const [year, month] = v.split("-").map(Number);
  return month! >= 1 && month! <= 12 && year! >= 2000 && year! <= 2100 ? { year: year!, month: month! } : null;
}

export interface WorkoutCompare {
  label: string;
  now: number;
  before: number;
  delta: number;
  kind: "kg" | "count" | "seconds";
}

/** Comparação com a última vez da mesma ficha: volume, séries, repetições e duração. */
export function compareWorkouts(
  cur: { started_at: string; ended_at: string; exercises: { sets: { weight_kg: number | null; reps: number }[] }[] },
  prev: { started_at: string; ended_at: string; exercises: { sets: { weight_kg: number | null; reps: number }[] }[] }
): WorkoutCompare[] {
  const totals = (w: typeof cur) => {
    let volume = 0;
    let sets = 0;
    let reps = 0;
    for (const e of w.exercises)
      for (const s of e.sets) {
        sets++;
        reps += s.reps;
        volume += (s.weight_kg ?? 0) * s.reps;
      }
    const seconds = Math.max(0, Math.round((new Date(w.ended_at).getTime() - new Date(w.started_at).getTime()) / 1000));
    return { volume: Math.round(volume * 100) / 100, sets, reps, seconds };
  };
  const a = totals(cur);
  const b = totals(prev);
  const row = (label: string, now: number, before: number, kind: WorkoutCompare["kind"]): WorkoutCompare => ({
    label,
    now,
    before,
    delta: Math.round((now - before) * 100) / 100,
    kind,
  });
  return [
    row("Volume", a.volume, b.volume, "kg"),
    row("Séries", a.sets, b.sets, "count"),
    row("Repetições", a.reps, b.reps, "count"),
    row("Duração", a.seconds, b.seconds, "seconds"),
  ];
}
