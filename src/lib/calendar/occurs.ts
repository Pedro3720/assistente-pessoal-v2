import type { EventRepeat } from "@/types/calendar";

function weekdayOf(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function lastDayOfMonth(dateStr: string): number {
  const [y, m] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Uma ocorrência do evento acontece na data D? (mesma regra do getEventsForMonth) */
export function occursOn(repeat: EventRepeat, baseDate: string, D: string): boolean {
  if (D < baseDate) return false;
  if (repeat === "none") return D === baseDate;
  if (repeat === "daily") return true;
  if (repeat === "weekly") return weekdayOf(D) === weekdayOf(baseDate);
  if (repeat === "monthly") {
    const baseDay = Number(baseDate.split("-")[2]);
    return Number(D.split("-")[2]) === Math.min(baseDay, lastDayOfMonth(D));
  }
  return false;
}
