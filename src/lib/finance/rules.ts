import { normalizeText } from "./text";
import type { CategoryRule } from "@/types/finance";

/**
 * Categoria da regra que bate com a descrição, ou null. Uma regra bate quando o texto dela aparece
 * no começo de uma palavra da descrição ("ifood" bate em "IFOOD *BURGER"). Havendo mais de uma,
 * vale a de texto mais longo (a mais específica).
 */
export function matchRule(
  description: string,
  rules: Pick<CategoryRule, "pattern" | "category_id">[]
): number | null {
  const d = ` ${normalizeText(description)}`;
  let best: { len: number; category: number } | null = null;
  for (const r of rules) {
    const p = normalizeText(r.pattern);
    if (p.length < 2 || !d.includes(` ${p}`)) continue;
    if (!best || p.length > best.len) best = { len: p.length, category: r.category_id };
  }
  return best?.category ?? null;
}

/** Texto sugerido para uma regra nova: as duas primeiras palavras da descrição, sem números. */
export function suggestPattern(description: string): string {
  return normalizeText(description)
    .split(" ")
    .filter((w) => w.length >= 2 && !/^\d+$/.test(w))
    .slice(0, 2)
    .join(" ");
}
