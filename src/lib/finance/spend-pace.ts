import { isCardCredit } from "./card-credit";

/** O mínimo de um lançamento para o ritmo do mês. */
export type PaceTx = {
  amount: number;
  type: string;
  card_id: number | null;
  is_transfer: boolean;
  is_card_payment: boolean;
  occurred_on: string;
};

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Gasto acumulado por dia (índice 0 = dia 1) até `lastDay`, com a regra de "Saiu" (month-totals.ts): compra
 * soma, estorno no cartão subtrai, transferência e pagamento de fatura ficam fora. Nunca abaixo de zero.
 */
export function spendPace(txs: PaceTx[], year: number, month: number, lastDay: number): number[] {
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  const daily = new Array<number>(Math.max(lastDay, 0)).fill(0);
  for (const t of txs) {
    if (t.is_transfer || t.is_card_payment || !t.occurred_on.startsWith(prefix)) continue;
    const day = Number(t.occurred_on.slice(8, 10));
    if (day < 1 || day > lastDay) continue;
    const v = Number(t.amount) || 0;
    if (isCardCredit(t)) daily[day - 1] -= v;
    else if (t.type === "expense") daily[day - 1] += v;
  }
  let acc = 0;
  return daily.map((d) => (acc = Math.max(acc + d, 0)));
}

/**
 * Diferença do gasto deste mês para o mês anterior: no mesmo dia (`sameDay`, mês atual) ou no mês inteiro.
 * `same` quando a diferença é menor que R$ 1. null sem dados para comparar.
 */
export function paceComparison(
  pace: number[],
  prevPace: number[] | null,
  sameDay: boolean
): { diff: number; sameDay: boolean; same: boolean } | null {
  if (!prevPace || prevPace.length === 0 || pace.length === 0) return null;
  const ref = sameDay ? prevPace[Math.min(pace.length, prevPace.length) - 1] : prevPace[prevPace.length - 1];
  const diff = Math.round((pace[pace.length - 1] - ref) * 100) / 100;
  return { diff, sameDay, same: Math.abs(diff) < 1 };
}
