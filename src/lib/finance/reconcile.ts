import { cycleWindow } from "./billing-cycle";
import type { ImportRow } from "./import-rows";

/**
 * Conferência da importação: o valor que o banco mostra no print (total da fatura ou saldo do dia) contra o que o
 * Zênite terá depois de importar (o que já está gravado mais as linhas marcadas). No dia a dia os prints mostram só
 * o que é novo, por isso a comparação é com o Zênite inteiro e não só com as linhas lidas.
 */
export type Reconcile = { status: "ok" | "missing" | "extra"; bank: number; zenite: number; diff: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Diferença de até 1 centavo confere. `missing`: o banco tem mais do que o Zênite. */
export function compareReconcile(bank: number, zenite: number): Reconcile {
  const d = round2(bank - zenite);
  return { status: Math.abs(d) <= 0.01 ? "ok" : d > 0 ? "missing" : "extra", bank, zenite, diff: Math.abs(d) <= 0.01 ? 0 : Math.abs(d) };
}

/** Janela de compras da fatura que vence em `dueDate`. Null sem os dois dias do ciclo. */
export function invoiceWindowFor(closingDay: number | null, dueDay: number | null, dueDate: string): { start: string; end: string } | null {
  const [y, m] = dueDate.split("-").map(Number);
  return cycleWindow(closingDay, dueDay, y, m);
}

/** O que as linhas marcadas somam na fatura: compra soma, crédito abate. A parcela lida cai na fatura do print. */
export function invoiceEffect(rows: ImportRow[], window: { start: string; end: string }): number {
  let s = 0;
  for (const r of rows) {
    if (r.skip || r.kind === "invoice_payment") continue;
    // parcela (lida ou de compra antiga) cai na fatura do print, seja qual for a data da compra
    if (!r.installment && r.kind !== "old_installment" && (r.date < window.start || r.date > window.end)) continue;
    s += r.type === "expense" ? r.amount : -r.amount;
  }
  return round2(s);
}

/** Quanto as linhas marcadas mudam o saldo da conta até o fim de `date`. O que vai para o cartão não mexe na conta. */
export function balanceEffect(rows: ImportRow[], date: string): number {
  let s = 0;
  for (const r of rows) {
    if (r.skip || r.date > date || r.kind === "card_expense") continue;
    s += r.type === "income" ? r.amount : -r.amount;
  }
  return round2(s);
}

/** Saldo do dia mais recente lido no print. */
export function latestBalance(balances: { date: string; balance: number }[] | undefined): { date: string; balance: number } | null {
  if (!balances || balances.length === 0) return null;
  return [...balances].sort((a, b) => b.date.localeCompare(a.date))[0];
}
