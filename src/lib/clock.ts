// Horário de Brasília para o relógio do Dashboard e o fundo automático.
// Módulo comum (sem "use client"): roda no servidor e no navegador.
const TZ = "America/Sao_Paulo";

export function spHour(now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(now)
  );
}

/** "09:53" */
export function formatSPClock(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
}

/** "Segunda-feira, 7 de dezembro" */
export function formatSPLongDate(now: Date = new Date()): string {
  const s = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
