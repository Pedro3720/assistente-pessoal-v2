import { monthBounds } from "@/lib/dates";
import { words } from "./text";
import { stripCardPrefix } from "./card-label";
import type {
  Bill,
  BillOccurrence,
  BillPayment,
  CardWithInvoice,
  OccurrenceStatus,
  Transaction,
  TxType,
} from "@/types/finance";

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => Number(monthBounds(y, m).end.slice(8, 10));

/**
 * Data da ocorrência da conta no mês, ou null se ela não cai nesse mês.
 * once: só no mês de due_date. monthly: todo mês a partir de due_date, no mesmo dia (31 vira o
 * último dia do mês). yearly: no mês de due_date, a partir do ano dele. Pausada (active false) não
 * gera ocorrência, exceto "once", que é um compromisso único.
 */
export function occurrenceDate(
  bill: Pick<Bill, "repeat" | "due_date" | "active">,
  year: number,
  month: number
): string | null {
  const [by, bm, bd] = bill.due_date.split("-").map(Number);
  if (bill.repeat === "once") return by === year && bm === month ? bill.due_date : null;
  if (!bill.active) return null;
  if (year * 12 + month < by * 12 + bm) return null;
  if (bill.repeat === "yearly" && bm !== month) return null;
  return `${year}-${pad(month)}-${pad(Math.min(bd, lastDay(year, month)))}`;
}

/** Primeiro dia do mês de uma data (YYYY-MM-DD). O pagamento de uma conta vale para o mês, não para o dia. */
export function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/** Dias de a até b (positivo quando b é depois). Datas YYYY-MM-DD, sem fuso. */
export function daysBetween(a: string, b: string): number {
  const toUTC = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUTC(b) - toUTC(a)) / 86_400_000);
}

/** Pago, atrasado (antes de hoje), vence logo (hoje até 3 dias) ou a vencer. */
export function occurrenceStatus(date: string, paid: boolean, today: string): OccurrenceStatus {
  if (paid) return "paid";
  if (date < today) return "late";
  if (daysBetween(today, date) <= 3) return "soon";
  return "open";
}

/** Ocorrências das contas cadastradas no mês, já com o pagamento (se houver) e o estado. */
export function billOccurrences(
  bills: Bill[],
  payments: BillPayment[],
  year: number,
  month: number,
  today: string
): BillOccurrence[] {
  const out: BillOccurrence[] = [];
  for (const b of bills) {
    const date = occurrenceDate(b, year, month);
    if (!date) continue;
    const payment = payments.find((p) => p.bill_id === b.id && p.period.slice(0, 7) === date.slice(0, 7)) ?? null;
    out.push({
      key: `bill-${b.id}-${date}`,
      kind: "bill",
      bill_id: b.id,
      card_id: b.card_id,
      description: b.description,
      amount: Number(b.amount),
      type: b.type,
      date,
      repeat: b.repeat,
      category_id: b.category_id,
      bank_id: b.bank_id,
      status: occurrenceStatus(date, !!payment, today),
      payment,
    });
  }
  return out;
}

/** A fatura do cartão que vence no mês visto, como linha de Próximos. Null sem vencimento ou sem valor. */
export function invoiceOccurrence(
  card: CardWithInvoice,
  paid: boolean,
  today: string
): BillOccurrence | null {
  if (!card.cycle_due || card.fatura_mes <= 0) return null;
  return {
    key: `invoice-${card.id}`,
    kind: "invoice",
    bill_id: null,
    card_id: card.id,
    description: `Fatura ${stripCardPrefix(card.name)}`,
    amount: card.fatura_mes,
    type: "expense",
    date: card.cycle_due,
    repeat: "invoice",
    category_id: null,
    bank_id: card.bank_id,
    status: occurrenceStatus(card.cycle_due, paid, today),
    payment: null,
  };
}

export type TxForMatch = Pick<
  Transaction,
  "id" | "description" | "amount" | "type" | "occurred_on" | "is_transfer" | "is_card_payment"
>;

/**
 * O lançamento pode ser o pagamento desta ocorrência? Mesmo tipo, não é transferência nem
 * pagamento de fatura, valor até 10% diferente, data até 7 dias de distância e pelo menos uma
 * palavra de 3+ letras em comum (sem acento).
 */
export function isPaymentCandidate(
  occ: { description: string; amount: number; type: TxType; date: string },
  t: TxForMatch
): boolean {
  if (t.type !== occ.type || t.is_transfer || t.is_card_payment) return false;
  if (Math.abs(Number(t.amount) - occ.amount) > occ.amount * 0.1) return false;
  if (Math.abs(daysBetween(occ.date, t.occurred_on)) > 7) return false;
  const occWords = new Set(words(occ.description));
  return words(t.description).some((w) => occWords.has(w));
}
