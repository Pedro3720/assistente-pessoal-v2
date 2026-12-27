"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { enforceRate } from "@/lib/ratelimit";
import { idParam } from "@/lib/validation/common";
import { billInput, periodParam } from "@/lib/validation/finance";
import { isPaymentCandidate, monthStart, type TxForMatch } from "@/lib/finance/bills";
import { shiftMonth } from "@/lib/dates";
import type { Bill, Transaction } from "@/types/finance";
import { parseInput } from "@/lib/validation/parse";
import { alreadySaved, parseClientKey } from "@/lib/client-key";
import { UserError } from "@/lib/errors";

function revalidate() {
  revalidatePath("/financas");
  revalidatePath("/");
}

/** Compra no cartão não mexe no saldo do banco: com cartão, a conta bancária fica nula. */
function normalizeBill<T extends { card_id: number | null; bank_id: number | null; type: string }>(b: T): T {
  // receita não tem cartão
  const base = b.type === "income" ? { ...b, card_id: null } : b;
  return base.card_id ? { ...base, bank_id: null } : base;
}

export async function createBill(raw: unknown, clientKey?: string) {
  const client_key = parseClientKey(clientKey);
  const input = normalizeBill(parseInput(billInput, raw));
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");
  const { error } = await supabase.from("bills").insert({ ...input, client_key, user_id: userId });
  if (error && !alreadySaved(error)) throw new Error(error.message);
  revalidate();
}

export async function updateBill(id: number, raw: unknown) {
  const rowId = parseInput(idParam, id);
  const input = normalizeBill(parseInput(billInput, raw));
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");
  const { error } = await supabase.from("bills").update(input).eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}

/** Exclui a conta e os pagamentos dela (cascade). Os lançamentos ficam. */
export async function deleteBill(id: number) {
  const rowId = parseInput(idParam, id);
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");
  const { error } = await supabase.from("bills").delete().eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}

async function readBill(billId: number): Promise<Bill> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("bills").select("*").eq("id", billId).single();
  if (error) throw new Error(error.message);
  return { ...(data as Bill), amount: Number((data as Bill).amount) };
}

/**
 * Lançamentos que podem ser o pagamento desta ocorrência (janela de 7 dias, mesma regra do pago
 * automático) e que ainda não estão ligados a outra conta.
 */
export async function findBillCandidates(billId: number, period: string): Promise<Transaction[]> {
  const id = parseInput(idParam, billId);
  const date = parseInput(periodParam, period);
  const bill = await readBill(id);
  const { supabase } = await requireUser();
  const [y, m] = date.split("-").map(Number);
  const prev = shiftMonth(y, m, -1);
  const next = shiftMonth(y, m, 1);
  const from = `${prev.year}-${String(prev.month).padStart(2, "0")}-20`;
  const to = `${next.year}-${String(next.month).padStart(2, "0")}-10`;
  const [txRes, payRes] = await Promise.all([
    supabase.from("transactions").select("*").gte("occurred_on", from).lte("occurred_on", to),
    supabase.from("bill_payments").select("transaction_id").not("transaction_id", "is", null),
  ]);
  if (txRes.error) throw new Error(txRes.error.message);
  // Fail-soft de propósito: se a leitura falhar (ex.: tabela ainda não existe antes da migração), trata como sem ligações.
  const used = new Set((payRes.data ?? []).map((p) => p.transaction_id as number));
  const occ = { description: bill.description, amount: bill.amount, type: bill.type, date };
  return ((txRes.data ?? []) as Transaction[]).filter(
    (t) => !used.has(t.id) && isPaymentCandidate(occ, t as TxForMatch)
  );
}

export type PayMode = { kind: "link"; transactionId: number } | { kind: "create" } | { kind: "none" };

/**
 * "Paguei" / "Recebi": liga a ocorrência a um lançamento que já existe, lança agora (cria o
 * lançamento com os dados da conta, na data da ocorrência) ou só marca sem lançamento.
 */
export async function payBill(billId: number, period: string, mode: PayMode) {
  const id = parseInput(idParam, billId);
  const date = parseInput(periodParam, period);
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");
  const periodKey = monthStart(date);
  let transactionId: number | null = null;
  let createdTxId: number | null = null;

  // Garante que a conta é do usuário (o .single() com RLS falha para conta de outro dono).
  const bill = await readBill(id);

  const { data: existing, error: existingError } = await supabase
    .from("bill_payments")
    .select("id")
    .eq("bill_id", id)
    .eq("period", periodKey)
    .maybeSingle();
  if (existingError) throw new Error(existingError.message);
  if (existing) throw new UserError("Esta conta já está marcada como paga neste mês.");

  if (mode.kind === "link") {
    const txId = parseInput(idParam, mode.transactionId);
    const { data: tx, error: txError } = await supabase
      .from("transactions")
      .select("id")
      .eq("id", txId)
      .maybeSingle();
    if (txError) throw new Error(txError.message);
    if (!tx) throw new UserError("Lançamento não encontrado.");
    const { data: used, error: usedError } = await supabase
      .from("bill_payments")
      .select("id")
      .eq("transaction_id", txId)
      .limit(1);
    if (usedError) throw new Error(usedError.message);
    if (used && used.length > 0) throw new UserError("Esse lançamento já está ligado a outra conta.");
    transactionId = txId;
  } else if (mode.kind === "create") {
    const { data, error } = await supabase
      .from("transactions")
      .insert({
        description: bill.description,
        amount: bill.amount,
        type: bill.type,
        category_id: bill.category_id,
        bank_id: bill.card_id ? null : bill.bank_id,
        card_id: bill.card_id,
        is_card_payment: false,
        occurred_on: date,
        user_id: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    transactionId = (data as { id: number }).id;
    createdTxId = transactionId;
  }

  const { error } = await supabase
    .from("bill_payments")
    .insert({ user_id: userId, bill_id: id, period: periodKey, transaction_id: transactionId, auto: false });
  if (error) {
    if (createdTxId !== null) {
      // Melhor esforço: não deixa lançamento órfão se o pagamento não foi gravado.
      await supabase.from("transactions").delete().eq("id", createdTxId);
    }
    throw new Error(error.message);
  }
  revalidate();
}

/** Desfaz o pago desta ocorrência. O lançamento ligado continua existindo. */
export async function unpayBill(billId: number, period: string) {
  const id = parseInput(idParam, billId);
  const date = parseInput(periodParam, period);
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");
  const { error } = await supabase.from("bill_payments").delete().eq("bill_id", id).eq("period", monthStart(date));
  if (error) throw new Error(error.message);
  revalidate();
}
