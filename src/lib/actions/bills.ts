"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { enforceRate } from "@/lib/ratelimit";
import { idParam } from "@/lib/validation/common";
import { billInput, periodParam } from "@/lib/validation/finance";
import { isPaymentCandidate, type TxForMatch } from "@/lib/finance/bills";
import { shiftMonth } from "@/lib/dates";
import type { Bill, Transaction } from "@/types/finance";

function revalidate() {
  revalidatePath("/financas");
  revalidatePath("/");
}

/** Compra no cartão não mexe no saldo do banco: com cartão, a conta bancária fica nula. */
function normalizeBill<T extends { card_id: number | null; bank_id: number | null }>(b: T): T {
  return b.card_id ? { ...b, bank_id: null } : b;
}

export async function createBill(raw: unknown) {
  const input = normalizeBill(billInput.parse(raw));
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");
  const { error } = await supabase.from("bills").insert({ ...input, user_id: userId });
  if (error) throw new Error(error.message);
  revalidate();
}

export async function updateBill(id: number, raw: unknown) {
  const rowId = idParam.parse(id);
  const input = normalizeBill(billInput.parse(raw));
  const { supabase } = await requireUser();
  const { error } = await supabase.from("bills").update(input).eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}

/** Exclui a conta e os pagamentos dela (cascade). Os lançamentos ficam. */
export async function deleteBill(id: number) {
  const rowId = idParam.parse(id);
  const { supabase } = await requireUser();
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
  const id = idParam.parse(billId);
  const date = periodParam.parse(period);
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
  const id = idParam.parse(billId);
  const date = periodParam.parse(period);
  const { supabase, userId } = await requireUser();
  let transactionId: number | null = null;

  if (mode.kind === "link") {
    transactionId = idParam.parse(mode.transactionId);
  } else if (mode.kind === "create") {
    const bill = await readBill(id);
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
  }

  const { error } = await supabase
    .from("bill_payments")
    .upsert(
      { user_id: userId, bill_id: id, period: date, transaction_id: transactionId, auto: false },
      { onConflict: "bill_id,period" }
    );
  if (error) throw new Error(error.message);
  revalidate();
}

/** Desfaz o pago desta ocorrência. O lançamento ligado continua existindo. */
export async function unpayBill(billId: number, period: string) {
  const id = idParam.parse(billId);
  const date = periodParam.parse(period);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("bill_payments").delete().eq("bill_id", id).eq("period", date);
  if (error) throw new Error(error.message);
  revalidate();
}
