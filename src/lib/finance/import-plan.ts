import { shiftMonth } from "@/lib/dates";
import { cycleWindow } from "./billing-cycle";

type Kind = "income" | "expense";

/**
 * Datas das parcelas `no` até `total` de uma compra lida na fatura que vence em `dueDate`.
 * Cada parcela cai no fechamento da fatura que vence (j - no) meses depois, então fica com certeza
 * dentro da janela da fatura certa. Cartão sem ciclo: dia 1 do mês, como `createInstallmentPurchase`.
 */
export function installmentDates(
  card: { closing_day: number | null; due_day: number | null },
  dueDate: string,
  no: number,
  total: number
): string[] {
  const [y, m] = dueDate.split("-").map(Number);
  const out: string[] = [];
  for (let j = no; j <= total; j++) {
    const t = shiftMonth(y, m, j - no);
    const w = cycleWindow(card.closing_day, card.due_day, t.year, t.month);
    out.push(w ? w.end : `${t.year}-${String(t.month).padStart(2, "0")}-01`);
  }
  return out;
}

/** Transação já gravada no destino (conta ou cartão), só com o que a comparação usa. */
export type ExistingTx = {
  id: number;
  amount: number;
  type: Kind;
  occurred_on: string;
  is_transfer: boolean;
  installments: number;
  installment_no: number;
};

/** Linha lida, do jeito que a comparação precisa. `amount` sempre positivo. */
export type DupCandidate = {
  id: string;
  amount: number;
  type: Kind;
  date: string;
  installment: { no: number; total: number } | null;
  transfer: boolean;
};

const cents = (v: number) => Math.round(Math.abs(v) * 100);
const dayDiff = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

/**
 * Ids das linhas que já existem no destino. Mesmo valor (em centavos) e mesmo tipo, e ainda:
 * parcela com mesmo número e total de parcelas; transferência só contra transferência; o resto com
 * até 1 dia de diferença. Um para um: cada transação gravada cobre uma linha só.
 */
export function findDuplicateIds(rows: DupCandidate[], existing: ExistingTx[]): Set<string> {
  const free = [...existing];
  const dup = new Set<string>();
  for (const r of rows) {
    const i = free.findIndex((e) => {
      if (cents(e.amount) !== cents(r.amount) || e.type !== r.type) return false;
      if (r.installment) return e.installments === r.installment.total && e.installment_no === r.installment.no;
      if (r.transfer && !e.is_transfer) return false;
      return dayDiff(e.occurred_on, r.date) <= 1;
    });
    if (i !== -1) {
      dup.add(r.id);
      free.splice(i, 1);
    }
  }
  return dup;
}
