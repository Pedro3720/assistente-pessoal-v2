const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** "Seg", "Ter"... de uma data YYYY-MM-DD (sem fuso, pela própria data). */
export function weekdayShort(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** Bloco de data do Dashboard: dia da semana pequeno e número. */
export function DateTile({ date }: { date: string }) {
  return (
    <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-white/12 leading-none">
      <span className="text-[9px] font-semibold uppercase text-white/60">{weekdayShort(date)}</span>
      <span className="mt-0.5 text-base font-bold">{Number(date.split("-")[2])}</span>
    </div>
  );
}
