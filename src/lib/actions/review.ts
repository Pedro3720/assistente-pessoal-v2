"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { enforceRate } from "@/lib/ratelimit";
import { idParam, categoryIdParam } from "@/lib/validation/common";
import { rulePatternInput } from "@/lib/validation/finance";
import { normalizeText } from "@/lib/finance/text";
import { matchRule } from "@/lib/finance/rules";
import { parseInput } from "@/lib/validation/parse";
import { UserError } from "@/lib/errors";

function revalidate() {
  revalidatePath("/financas");
  revalidatePath("/");
}

/**
 * Confirma a categoria de um lançamento e o marca como revisado. Com `rulePattern`, grava a regra
 * (texto normalizado; o mesmo texto troca a categoria da regra existente) e aplica a categoria nos
 * outros lançamentos ainda para revisar que batem com ela (continuam para revisar: a regra sugere,
 * a revisão confirma). Devolve quantos outros receberam a categoria.
 */
export async function reviewTransaction(
  id: number,
  categoryId: number | null,
  rulePattern: string | null
): Promise<{ applied: number }> {
  const rowId = parseInput(idParam, id);
  const catId = parseInput(categoryIdParam, categoryId);
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");

  // lido antes de gravar: a categoria antiga diz quais parcelas futuras ainda são cópia desta
  const { data: own } = await supabase
    .from("transactions")
    .select("purchase_group,installment_no,category_id")
    .eq("id", rowId)
    .eq("user_id", userId)
    .maybeSingle();

  const { error } = await supabase
    .from("transactions")
    .update({ category_id: catId, reviewed: true })
    .eq("id", rowId);
  if (error) throw new Error(error.message);

  // Parcela: as parcelas seguintes da mesma compra que ainda estão com a categoria antiga (ou sem
  // nenhuma) recebem a nova. Parcela anterior e parcela que o usuário já trocou ficam como estão.
  const group = (own?.purchase_group as string | null) ?? null;
  if (group && catId !== null) {
    const oldCat = (own?.category_id as number | null) ?? null;
    let q = supabase
      .from("transactions")
      .update({ category_id: catId })
      .eq("user_id", userId)
      .eq("purchase_group", group)
      .gt("installment_no", Number(own?.installment_no) || 1);
    q = oldCat === null ? q.is("category_id", null) : q.or(`category_id.is.null,category_id.eq.${oldCat}`);
    const { error: groupErr } = await q;
    if (groupErr) throw new Error(groupErr.message);
  }

  let applied = 0;
  if (rulePattern !== null && catId !== null) {
    const pattern = normalizeText(parseInput(rulePatternInput, rulePattern));
    if (pattern.length < 2) throw new UserError("Texto da regra muito curto");
    const { error: ruleErr } = await supabase
      .from("category_rules")
      .upsert({ user_id: userId, pattern, category_id: catId }, { onConflict: "user_id,pattern" });
    if (ruleErr) throw new Error(ruleErr.message);

    const { data: pending } = await supabase
      .from("transactions")
      .select("id,description")
      .eq("reviewed", false)
      .eq("is_transfer", false)
      .eq("is_card_payment", false);
    const ids = (pending ?? [])
      .filter((t) => matchRule(t.description as string, [{ pattern, category_id: catId }]) !== null)
      .map((t) => t.id as number);
    if (ids.length > 0) {
      const { error: upErr } = await supabase.from("transactions").update({ category_id: catId }).in("id", ids);
      if (upErr) throw new Error(upErr.message);
      applied = ids.length;
    }
  }
  revalidate();
  return { applied };
}

const idsParam = z.array(idParam).min(1).max(500);

/** Marca como revisados (botão "Revisado" da linha e "Marcar tudo como revisado"). */
export async function markReviewed(ids: number[]) {
  const rowIds = parseInput(idsParam, ids);
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");

  const { error } = await supabase.from("transactions").update({ reviewed: true }).in("id", rowIds);
  if (error) throw new Error(error.message);
  revalidate();
}

export async function deleteCategoryRule(id: number) {
  const rowId = parseInput(idParam, id);
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");

  const { error } = await supabase.from("category_rules").delete().eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}
