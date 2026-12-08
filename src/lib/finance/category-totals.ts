import type { Category, Transaction } from "@/types/finance";
import { isCardCredit } from "./card-credit";

export type CategoryTotal = {
  key: string;
  name: string;
  icon: string;
  total: number;
  /** fração do total de saídas (0 a 1) */
  share: number;
  color: string;
};

/** Cores por posição (maior gasto primeiro); "Sem categoria" fica cinza. */
const PALETTE = [
  "#f97316", "#3b82f6", "#ec4899", "#10b981", "#8b5cf6", "#eab308", "#14b8a6", "#ef4444",
  "#06b6d4", "#84cc16", "#d946ef", "#6366f1",
];

/**
 * Gastos do mês por categoria, do maior para o menor. Só a compra conta: ficam de fora
 * transferência e pagamento de fatura (Onda 25), igual a "Saiu" e a totals.expense. O estorno no
 * cartão (Onda 28b) abate a categoria dele; categoria que fica com total zero ou negativo
 * (estorno de compra de outro mês) sai da lista.
 */
export function categoryTotals(transactions: Transaction[], categories: Category[]): CategoryTotal[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const sums = new Map<string, { name: string; icon: string; total: number }>();
  for (const t of transactions) {
    if (t.is_transfer || t.is_card_payment) continue;
    const credit = isCardCredit(t);
    if (t.type !== "expense" && !credit) continue;
    const cat = t.category_id != null ? byId.get(t.category_id) : undefined;
    const key = cat ? String(cat.id) : "none";
    const prev = sums.get(key) ?? { name: cat?.name ?? "Sem categoria", icon: cat?.icon ?? "tag", total: 0 };
    prev.total += (credit ? -1 : 1) * Number(t.amount);
    sums.set(key, prev);
  }
  const kept = [...sums.entries()].filter(([, v]) => v.total > 0);
  const all = kept.reduce((s, [, v]) => s + v.total, 0);
  let i = 0;
  return kept
    .sort((a, b) => b[1].total - a[1].total)
    .map(([key, v]) => ({
      key,
      ...v,
      share: all > 0 ? v.total / all : 0,
      color: key === "none" ? "#94a3b8" : PALETTE[i++ % PALETTE.length],
    }));
}
