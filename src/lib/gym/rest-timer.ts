/** Segundos que faltam (arredonda para cima; 0 quando acabou). */
export function restRemaining(end: number, now: number): number {
  return Math.max(0, Math.ceil((end - now) / 1000));
}

/** Soma ou tira segundos do descanso; nunca antes de agora. */
export function adjustRest(end: number, now: number, deltaSeconds: number): number {
  return Math.max(now, end + deltaSeconds * 1000);
}

/** 65 → "1:05"; 3725 → "1:02:05". */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
