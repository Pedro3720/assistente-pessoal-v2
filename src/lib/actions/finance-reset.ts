"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { enforceRate } from "@/lib/ratelimit";
import { pluggy } from "@/lib/pluggy/client";
import { UserError } from "@/lib/errors";

export type FinanceResetCounts = {
  transactions: number;
  bills: number;
  cards: number;
  banks: number;
  connections: number;
};

/** Quantas linhas de cada tipo o "Zerar Finanças" vai apagar (para mostrar antes de confirmar). */
export async function getFinanceResetCounts(): Promise<FinanceResetCounts> {
  const { supabase, userId } = await requireUser();
  const count = async (table: string) => {
    const { count: n, error } = await supabase
      .from(table)
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return n ?? 0;
  };
  const [transactions, bills, cards, banks, connections] = await Promise.all([
    count("transactions"),
    count("bills"),
    count("credit_cards"),
    count("banks"),
    count("pluggy_items"),
  ]);
  return { transactions, bills, cards, banks, connections };
}

/**
 * Zera Finanças: apaga numa transação só (função reset_finance no banco) lançamentos, Próximos,
 * cartões, contas bancárias e conexões. Categorias e regras ficam. Depois desliga no Pluggy as
 * conexões que a função apagou (melhor esforço: um erro lá não desfaz o que foi zerado).
 * Devolve quantas conexões não puderam ser desligadas no Pluggy.
 */
export async function resetFinance(confirmText: string): Promise<{ pluggyFailed: number }> {
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas ações em pouco tempo. Aguarde um instante.");
  if (confirmText.trim().toUpperCase() !== "ZERAR") throw new UserError("Digite ZERAR para confirmar.");

  const { data, error } = await supabase.rpc("reset_finance");
  if (error) throw new Error(`Não foi possível zerar Finanças: ${error.message}`);
  const itemIds = ((data ?? []) as unknown[]).map(String);

  const results = await Promise.allSettled(itemIds.map(async (id) => pluggy().deleteItem(id)));
  let pluggyFailed = 0;
  for (const r of results) {
    if (r.status === "rejected") {
      pluggyFailed += 1;
      console.error("[pluggy] deleteItem (zerar):", r.reason instanceof Error ? r.reason.message : r.reason);
    }
  }

  revalidatePath("/financas");
  revalidatePath("/");
  return { pluggyFailed };
}
