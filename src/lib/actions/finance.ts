"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth/session";
import { enforceRate } from "@/lib/ratelimit";
import { idParam, uuidParam, categoryIdParam, descriptionParam } from "@/lib/validation/common";
import { shiftMonth } from "@/lib/dates";
import {
  transactionInput,
  bankInput,
  cardInput,
  categoryInput,
  installmentInput,
  transferInput,
  type TransactionInput,
} from "@/lib/validation/finance";
import { DEFAULT_CATEGORIES } from "@/lib/finance/defaults";
import { autoLinkBills } from "@/lib/finance/bill-link";
import { parseInput } from "@/lib/validation/parse";
import { UserError } from "@/lib/errors";

function revalidate() {
  revalidatePath("/financas");
  revalidatePath("/");
}

/** Compra no cartão não mexe no saldo do banco (bank_id NULL). */
function normalizeTx(input: TransactionInput): TransactionInput {
  if (input.card_id && !input.is_card_payment) {
    return { ...input, bank_id: null };
  }
  return input;
}

// ─── Categorias ───────────────────────────────────────────
function categoryError(error: { code?: string; message: string }): Error {
  return error.code === "23505" ? new UserError("Já existe uma categoria com esse nome.") : new Error(error.message);
}

export async function ensureDefaultCategories() {
  const { supabase, userId } = await requireUser();
  const { count, error } = await supabase
    .from("categories")
    .select("id", { count: "exact", head: true });
  if (error) throw new Error(error.message);
  if ((count ?? 0) > 0) return;

  const rows = DEFAULT_CATEGORIES.map((c) => ({ ...c, user_id: userId }));
  const { error: insErr } = await supabase
    .from("categories")
    .upsert(rows, { onConflict: "user_id,kind,name_key", ignoreDuplicates: true });
  if (insErr) throw new Error(insErr.message);
  revalidate();
}

export async function createCategory(raw: unknown) {
  const input = parseInput(categoryInput, raw);
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("categories")
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw categoryError(error);
  revalidate();
  return data;
}

export async function updateCategory(id: number, raw: unknown) {
  const rowId = parseInput(idParam, id);
  const input = parseInput(categoryInput.partial(), raw);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("categories").update(input).eq("id", rowId);
  if (error) throw categoryError(error);
  revalidate();
}

export async function deleteCategory(id: number) {
  const rowId = parseInput(idParam, id);
  const { supabase } = await requireUser();
  await supabase.from("transactions").update({ category_id: null }).eq("category_id", rowId);
  const { error } = await supabase.from("categories").delete().eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}

// ─── Contas (banks) ───────────────────────────────────────
export async function createBank(raw: unknown) {
  const input = parseInput(bankInput, raw);
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("banks")
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw new Error(error.message);
  revalidate();
  return data;
}

export async function updateBank(id: number, raw: unknown) {
  const rowId = parseInput(idParam, id);
  const input = parseInput(bankInput.partial(), raw);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("banks").update(input).eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}

export async function deleteBank(id: number) {
  const rowId = parseInput(idParam, id);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("banks").delete().eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}

// ─── Cartões ──────────────────────────────────────────────
export async function createCard(raw: unknown) {
  const input = parseInput(cardInput, raw);
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase
    .from("credit_cards")
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw new Error(error.message);
  revalidate();
  return data;
}

export async function updateCard(id: number, raw: unknown) {
  const rowId = parseInput(idParam, id);
  const input = parseInput(cardInput.partial(), raw);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("credit_cards").update(input).eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}

export async function deleteCard(id: number) {
  const rowId = parseInput(idParam, id);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("credit_cards").delete().eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}

// ─── Transações ───────────────────────────────────────────
/** Chave da tentativa vinda do formulário (ver a migração 33): reenviar o mesmo lançamento não grava duas vezes. */
const clientKeyParam = uuidParam.optional();

/** O banco recusou porque esta tentativa já tinha sido gravada: para a pessoa, está salvo. */
const alreadySaved = (error: { code?: string; message: string }) =>
  error.code === "23505" && error.message.includes("transactions_client_key_uidx");

export async function createTransaction(raw: unknown, clientKey?: string): Promise<{ id: number }> {
  const client_key = parseInput(clientKeyParam, clientKey) ?? null;
  const input = normalizeTx(parseInput(transactionInput, raw));
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");
  const { data, error } = await supabase
    .from("transactions")
    .insert({ ...input, client_key, user_id: userId })
    .select("id")
    .single();
  if (error && alreadySaved(error)) {
    const { data: saved, error: e } = await supabase.from("transactions").select("id").eq("client_key", client_key).single();
    if (e) throw new Error(e.message);
    revalidate();
    return saved as { id: number };
  }
  if (error) throw new Error(error.message);
  const id = (data as { id: number }).id;
  await autoLinkBills(supabase, userId, [id]);
  revalidate();
  return { id };
}

export async function updateTransaction(id: number, raw: unknown) {
  const rowId = parseInput(idParam, id);
  const input = normalizeTx(parseInput(transactionInput, raw));
  const { supabase } = await requireUser();
  const { error } = await supabase.from("transactions").update(input).eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}

/**
 * Troca só a categoria de uma transação (ex.: linha da fatura do cartão).
 * `updateTransaction` exige o objeto inteiro e um reenvio parcial dos demais
 * campos "como estavam" cria lost update se algo mudou nesse meio tempo; esta
 * action evita isso tocando apenas a coluna `category_id`.
 */
export async function updateTransactionCategory(id: number, categoryId: number | null) {
  const rowId = parseInput(idParam, id);
  const catId = parseInput(categoryIdParam, categoryId);
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("transactions")
    .update({ category_id: catId })
    .eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}

/** Apaga os pagamentos automáticos de contas ligados aos lançamentos que vão ser apagados. Falha em silêncio (tabela pode não existir ainda). */
async function unlinkAutoBillPayments(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  txIds: number[]
) {
  if (txIds.length === 0) return;
  try {
    await supabase.from("bill_payments").delete().eq("auto", true).in("transaction_id", txIds);
  } catch {
    /* ignora */
  }
}

export async function deleteTransaction(id: number) {
  const rowId = parseInput(idParam, id);
  const { supabase } = await requireUser();
  await unlinkAutoBillPayments(supabase, [rowId]);
  const { error } = await supabase.from("transactions").delete().eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}

export async function createInstallmentPurchase(raw: unknown, clientKey?: string) {
  const client_key = parseInput(clientKeyParam, clientKey) ?? null;
  const parsed = parseInput(installmentInput, raw);
  const { installments, ...core } = parsed;
  const base = normalizeTx(core);
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");

  if (installments <= 1 || !base.card_id || base.type !== "expense" || base.is_card_payment) {
    // sem parcelamento: comporta como transação normal
    const { error } = await supabase.from("transactions").insert({ ...base, client_key, user_id: userId });
    if (error && !alreadySaved(error)) throw new Error(error.message);
    revalidate();
    return;
  }

  const { data: card } = await supabase
    .from("credit_cards")
    .select("closing_day")
    .eq("id", base.card_id)
    .single();
  const closingDay = (card?.closing_day as number | null) ?? null;

  const cents = Math.round(base.amount * 100);
  const per = Math.floor(cents / installments);
  const group = randomUUID();
  const [oy, om, od] = base.occurred_on.split("-").map(Number);
  const first = closingDay && od > closingDay ? shiftMonth(oy, om, 1) : { year: oy, month: om };

  const rows = Array.from({ length: installments }, (_, i) => {
    const k = i + 1;
    const amountCents = k === installments ? cents - per * (installments - 1) : per;
    const bm = shiftMonth(first.year, first.month, k - 1);
    const occurred_on = `${bm.year}-${String(bm.month).padStart(2, "0")}-01`;
    return {
      ...base,
      amount: amountCents / 100,
      occurred_on,
      description: `${base.description} (${k}/${installments})`,
      purchase_group: group,
      installments,
      installment_no: k,
      // só na primeira: se ela já existe, o banco recusa o conjunto inteiro
      client_key: k === 1 ? client_key : null,
      user_id: userId,
    };
  });

  const { error } = await supabase.from("transactions").insert(rows);
  if (error && !alreadySaved(error)) throw new Error(error.message);
  revalidate();
}

/**
 * Renomeia TODAS as parcelas da mesma compra: elas são o mesmo item, e
 * renomear só a da fatura aberta deixaria a lista inconsistente nos meses
 * seguintes (o mês seguinte mostraria o título antigo).
 *
 * O sufixo "(k/n)" é reaplicado linha a linha, no mesmo formato que
 * `createInstallmentPurchase` grava. Um UPDATE único com o texto puro para o
 * grupo inteiro deixava N linhas idênticas na aba Transações, sem como saber
 * qual parcela é qual: perda de dado irreversível, disparada por uma
 * conveniência de UI. Por isso a action lê as linhas antes de escrever.
 */
export async function renameInstallmentGroup(purchaseGroup: string, titulo: string) {
  const group = parseInput(uuidParam, purchaseGroup);
  // o título que chega da UI já vem sem o sufixo (buildInstallmentGroups o
  // remove para exibir); tirar de novo protege de quem digitar o sufixo à mão
  // e acabar com "Monitor (3/10) (3/10)".
  const desc = parseInput(descriptionParam, titulo)
    .replace(/\s*\(\s*\d{1,2}\s*\/\s*\d{1,2}\s*\)\s*$/, "")
    .trim();
  if (!desc) throw new UserError("Título obrigatório");

  const { supabase } = await requireUser();

  const { data: parcelas, error: readError } = await supabase
    .from("transactions")
    .select("id,installment_no,installments")
    .eq("purchase_group", group);
  if (readError) throw new Error(readError.message);
  if (!parcelas || parcelas.length === 0) return;

  const results = await Promise.all(
    parcelas.map((p) => {
      const k = Number(p.installment_no) || 0;
      const n = Number(p.installments) || 0;
      const description = k > 0 && n > 1 ? `${desc} (${k}/${n})` : desc;
      return supabase.from("transactions").update({ description }).eq("id", p.id);
    })
  );
  const falhou = results.find((r) => r.error);
  if (falhou?.error) throw new Error(falhou.error.message);

  revalidate();
}

export async function deleteTransactionGroup(group: string) {
  const g = parseInput(uuidParam, group);
  const { supabase } = await requireUser();
  const { data: grp } = await supabase.from("transactions").select("id").eq("purchase_group", g);
  await unlinkAutoBillPayments(supabase, (grp ?? []).map((r) => r.id as number));
  const { error } = await supabase.from("transactions").delete().eq("purchase_group", g);
  if (error) throw new Error(error.message);
  revalidate();
}

export async function createTransfer(raw: unknown, clientKey?: string) {
  const client_key = parseInput(clientKeyParam, clientKey) ?? null;
  const input = parseInput(transferInput, raw);
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");
  const group = randomUUID();
  const base = {
    description: input.description,
    amount: input.amount,
    category_id: null,
    card_id: null,
    is_card_payment: false,
    occurred_on: input.occurred_on,
    is_transfer: true,
    transfer_group: group,
    user_id: userId,
  };
  const rows = [
    { ...base, type: "expense" as const, bank_id: input.from_bank_id, client_key },
    { ...base, type: "income" as const, bank_id: input.to_bank_id, client_key: null },
  ];
  const { error } = await supabase.from("transactions").insert(rows);
  if (error && !alreadySaved(error)) throw new Error(error.message);
  revalidate();
}

export async function deleteTransferGroup(group: string) {
  const g = parseInput(uuidParam, group);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("transactions").delete().eq("transfer_group", g);
  if (error) throw new Error(error.message);
  revalidate();
}
