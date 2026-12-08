import type { Category, Transaction } from "@/types/finance";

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
const PALETTE = ["#f97316", "#3b82f6", "#ec4899", "#10b981", "#8b5cf6", "#eab308", "#14b8a6", "#ef4444"];

/**
 * Gastos do mês por categoria, do maior para o menor. Só a compra conta: ficam de fora
 * transferência e pagamento de fatura (Onda 25), igual a "Saiu" e a totals.expense.
 */
export function categoryTotals(transactions: Transaction[], categories: Category[]): CategoryTotal[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const sums = new Map<string, { name: string; icon: string; total: number }>();
  let all = 0;
  for (const t of transactions) {
    if (t.type !== "expense" || t.is_transfer || t.is_card_payment) continue;
    const cat = t.category_id != null ? byId.get(t.category_id) : undefined;
    const key = cat ? String(cat.id) : "none";
    const prev = sums.get(key) ?? { name: cat?.name ?? "Sem categoria", icon: cat?.icon ?? "tag", total: 0 };
    prev.total += Number(t.amount);
    sums.set(key, prev);
    all += Number(t.amount);
  }
  let i = 0;
  return [...sums.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .map(([key, v]) => ({
      key,
      ...v,
      share: all > 0 ? v.total / all : 0,
      color: key === "none" ? "#94a3b8" : PALETTE[i++ % PALETTE.length],
    }));
}
