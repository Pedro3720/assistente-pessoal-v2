import { todayISO } from "@/lib/dates";
import type { CardWithInvoice, Transaction } from "@/types/finance";

export type InvoiceEstado = "aberta" | "fechada" | "paga" | "vazia";

/**
 * Estado da fatura em foco, sem campo novo no banco:
 * vazia sem valor; aberta sem ciclo ou antes do fechamento; paga quando os pagamentos
 * (is_card_payment) entre o fechamento e o vencimento somam a fatura; fechada no resto.
 * `payments` já vem filtrado por cartão.
 */
export function invoiceStatus(
  card: CardWithInvoice,
  payments: Transaction[],
  today: string = todayISO()
): { estado: InvoiceEstado; pago: number; vencimento: string | null } {
  const { cycle_end: cycleEnd, cycle_due: vencimento } = card;
  if (card.fatura_mes <= 0) return { estado: "vazia", pago: 0, vencimento: vencimento ?? null };
  if (!cycleEnd || !vencimento) return { estado: "aberta", pago: 0, vencimento: null };
  if (today < cycleEnd) return { estado: "aberta", pago: 0, vencimento };
  const noCiclo = payments.filter((t) => t.occurred_on >= cycleEnd && t.occurred_on <= vencimento);
  const pago = noCiclo.reduce((s, t) => s + Number(t.amount), 0);
  // em centavos: a soma das compras em ponto flutuante pode dar 2621.0400000000004 e
  // um pagamento exato de 2621.04 não seria "paga"
  const cents = (v: number) => Math.round(v * 100);
  if (noCiclo.length > 0 && cents(pago) >= cents(card.fatura_mes)) return { estado: "paga", pago, vencimento };
  return { estado: "fechada", pago, vencimento };
}
