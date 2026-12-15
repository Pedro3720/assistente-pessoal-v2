import { shiftMonth } from "@/lib/dates";
import { cycleWindow, dueDate } from "./billing-cycle";
import { merchantKey } from "./merchant-key";
import type { ExistingTx } from "./import-plan";
import type { ImportRow } from "./import-rows";

const dayDiff = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
const firstWord = (d: string) => merchantKey(d).split(" ")[0] ?? "";

/**
 * Vencimento da fatura que contém a compra mais recente do bloco, pelo ciclo do cartão. Usado quando a leitura
 * não traz o vencimento (a fatura aberta do Bradesco não traz). Null sem ciclo ou sem datas.
 */
export function inferDueDate(closingDay: number | null, dueDay: number | null, dates: string[]): string | null {
  if (!closingDay || !dueDay || dates.length === 0) return null;
  const last = [...dates].sort()[dates.length - 1];
  const [y, m] = last.split("-").map(Number);
  for (let k = -1; k <= 2; k++) {
    const t = shiftMonth(y, m, k);
    const w = cycleWindow(closingDay, dueDay, t.year, t.month);
    if (w && last >= w.start && last <= w.end) return dueDate(dueDay, t.year, t.month);
  }
  return null;
}

/**
 * Parcela de compra antiga: gasto comum da fatura, sem número de parcela, com data antes do período da fatura
 * (a fatura aberta lista a parcela com a data da compra original). Idempotente: com outra janela, a linha que
 * deixou de ser antiga volta a ser compra comum; o que o usuário digitou em "parcela __ de __" fica.
 */
export function markOldInstallments(rows: ImportRow[], window: { start: string; end: string } | null): ImportRow[] {
  let changed = false;
  const out = rows.map((r): ImportRow => {
    const candidate = r.kind === "normal" || r.kind === "old_installment";
    const old = window !== null && candidate && r.type === "expense" && !r.installment && !r.pixCredit && r.date < window.start;
    if (old) {
      if (r.kind === "old_installment" && r.parcel?.closingDate === window.end) return r;
      changed = true;
      return { ...r, kind: "old_installment", parcel: { no: r.parcel?.no ?? null, total: r.parcel?.total ?? null, closingDate: window.end } };
    }
    if (r.kind === "old_installment") {
      changed = true;
      return { ...r, kind: "normal", parcel: null };
    }
    return r;
  });
  return changed ? out : rows;
}

/**
 * Parcelas antigas que já estão gravadas no cartão: parcela (`installments > 1`) da mesma loja (primeira palavra
 * de `merchantKey`), valor com até R$ 0,10 de diferença e data até 35 dias do fechamento desta fatura. Cada
 * parcela gravada cobre uma linha só, preferindo o valor mais próximo.
 */
export function findOldInstallmentDups(rows: ImportRow[], existing: ExistingTx[], expectedDate: string): Set<string> {
  const used = new Set<number>();
  const out = new Set<string>();
  for (const r of rows) {
    if (r.kind !== "old_installment") continue;
    const key = firstWord(r.description);
    if (!key) continue;
    const hit = existing
      .filter(
        (e) =>
          !used.has(e.id) &&
          e.type === "expense" &&
          !e.is_transfer &&
          e.installments > 1 &&
          e.description !== undefined &&
          firstWord(e.description) === key &&
          Math.abs(e.amount - r.amount) <= 0.1 + 1e-9 &&
          dayDiff(e.occurred_on, expectedDate) <= 35
      )
      .sort((a, b) => Math.abs(a.amount - r.amount) - Math.abs(b.amount - r.amount) || dayDiff(a.occurred_on, expectedDate) - dayDiff(b.occurred_on, expectedDate))[0];
    if (hit) {
      used.add(hit.id);
      out.add(r.id);
    }
  }
  return out;
}
