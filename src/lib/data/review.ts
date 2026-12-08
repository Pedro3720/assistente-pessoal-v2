import { createClient } from "@/lib/supabase/server";
import type { CategoryRule, Transaction } from "@/types/finance";

/**
 * Lançamentos esperando revisão, de qualquer mês (é uma caixa de entrada: um lançamento antigo não
 * pode ficar escondido pelo mês visto). Fallback vazio se a coluna ainda não existir.
 */
export async function getPendingReview(): Promise<Transaction[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("reviewed", false)
    .order("occurred_on", { ascending: false })
    .order("id", { ascending: false })
    .limit(200);
  if (error) return [];
  return (data ?? []) as Transaction[];
}

/** Regras de categoria do usuário, da mais longa (mais específica) para a mais curta. */
export async function getCategoryRules(): Promise<CategoryRule[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("category_rules").select("id,pattern,category_id");
  if (error) return [];
  return ((data ?? []) as CategoryRule[]).sort((a, b) => b.pattern.length - a.pattern.length);
}
