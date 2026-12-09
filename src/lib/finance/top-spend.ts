import type { CategoryTotal } from "./category-totals";

/** As n maiores categorias de gasto e, se sobrar alguma, uma fatia "Outros" com o resto (Onda 30). */
export function topSpend(totals: CategoryTotal[], n: number): CategoryTotal[] {
  if (totals.length <= n) return totals;
  const rest = totals.slice(n);
  const outros: CategoryTotal = {
    key: "outros",
    name: "Outros",
    icon: "tag",
    total: Math.round(rest.reduce((s, t) => s + t.total, 0) * 100) / 100,
    share: rest.reduce((s, t) => s + t.share, 0),
    color: "#64748b",
  };
  return [...totals.slice(0, n), outros];
}
