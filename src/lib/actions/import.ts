"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth/session";
import { enforceRate } from "@/lib/ratelimit";
import { importRangeInput, importStatementInput, reconcileInput } from "@/lib/validation/finance";
import { buildHistory, type HistoryEntry } from "@/lib/finance/categorize";
import { installmentDates, type ExistingTx } from "@/lib/finance/import-plan";
import { autoLinkBills } from "@/lib/finance/bill-link";
import { invoiceWindowFor } from "@/lib/finance/reconcile";
import { categoryKindOf } from "@/lib/finance/card-credit";
import { addDaysISO, todayISO } from "@/lib/dates";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { parseInput } from "@/lib/validation/parse";
import { UserError } from "@/lib/errors";

function revalidate() {
  revalidatePath("/financas");
  revalidatePath("/");
}

export type ImportContext = {
  rules: { pattern: string; category_id: number }[];
  history: Record<string, HistoryEntry[]>;
};

/**
 * Regras do usuário e histórico de categorias por loja (lançamentos revisados dos últimos 12 meses),
 * para a tela de importação sugerir a categoria.
 */
export async function loadImportContext(): Promise<ImportContext> {
  const { supabase } = await requireUser();
  const from = addDaysISO(todayISO(), -365);
  const [rulesRes, txRes] = await Promise.all([
    supabase.from("category_rules").select("pattern,category_id"),
    supabase
      .from("transactions")
      .select("description,type,category_id,occurred_on,purchase_group")
      .not("category_id", "is", null)
      .eq("reviewed", true)
      .eq("is_transfer", false)
      .gte("occurred_on", from)
      // parcela futura não é escolha do usuário ainda: só o que já aconteceu entra no histórico
      .lte("occurred_on", todayISO())
      .order("occurred_on", { ascending: false })
      .limit(5000),
  ]);
  if (rulesRes.error) throw new Error(rulesRes.error.message);
  if (txRes.error) throw new Error(txRes.error.message);
  return {
    rules: (rulesRes.data ?? []) as ImportContext["rules"],
    history: buildHistory(onePerPurchase((txRes.data ?? []) as (Parameters<typeof buildHistory>[0][number] & { purchase_group: string | null })[])),
  };
}

/** Uma compra parcelada conta uma vez no histórico, não uma por parcela (a lista vem da mais recente). */
function onePerPurchase<T extends { purchase_group: string | null }>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    if (!r.purchase_group) return true;
    if (seen.has(r.purchase_group)) return false;
    seen.add(r.purchase_group);
    return true;
  });
}

/** Lançamentos já gravados no destino e no período, para marcar "Já existe" na revisão. */
const DUP_LIMIT = 5000;
/** Teto de linhas gravadas numa importação, contando as parcelas futuras. */
const MAX_INSERTS = 2000;

export async function findImportDuplicates(raw: unknown): Promise<ExistingTx[]> {
  const { bankId, cardId, from, to } = parseInput(importRangeInput, raw);
  if ((bankId === null) === (cardId === null)) throw new UserError("Escolha a conta ou o cartão de destino.");
  const { supabase } = await requireUser();
  let q = supabase
    .from("transactions")
    .select("id,amount,type,occurred_on,is_transfer,installments,installment_no,description")
    .gte("occurred_on", from)
    .lte("occurred_on", to)
    .order("occurred_on")
    .limit(DUP_LIMIT);
  q = cardId !== null ? q.eq("card_id", cardId).eq("is_card_payment", false) : q.eq("bank_id", bankId as number);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  // cortar a lista em silêncio deixaria duplicados passarem
  if ((data ?? []).length >= DUP_LIMIT) throw new UserError("Período grande demais para conferir duplicados. Importe um extrato menor.");
  return (data ?? []).map((r) => ({
    id: r.id as number,
    amount: Number(r.amount),
    type: r.type as ExistingTx["type"],
    occurred_on: r.occurred_on as string,
    is_transfer: Boolean(r.is_transfer),
    installments: Number(r.installments) || 1,
    installment_no: Number(r.installment_no) || 1,
    description: (r.description as string | null) ?? "",
  }));
}

/** Total da fatura de um vencimento, ou saldo da conta no fim de um dia, como estão gravados no Zênite. */
export async function loadReconcile(raw: unknown): Promise<number | null> {
  const input = parseInput(reconcileInput, raw);
  const { supabase } = await requireUser();
  const sum = (rows: { amount: unknown; type: unknown }[], sign: (type: string) => number) =>
    Math.round(rows.reduce((s, r) => s + sign(String(r.type)) * (Number(r.amount) || 0), 0) * 100) / 100;
  if (input.kind === "card") {
    const w = invoiceWindowFor(input.closingDay, input.dueDay, input.dueDate);
    if (!w) return null;
    const { data, error } = await supabase
      .from("transactions")
      .select("amount,type")
      .eq("card_id", input.cardId)
      .eq("is_card_payment", false)
      .gte("occurred_on", w.start)
      .lte("occurred_on", w.end);
    if (error) throw new Error(error.message);
    // compra soma, crédito (estorno) abate
    return sum(data ?? [], (type) => (type === "income" ? -1 : 1));
  }
  const [bankRes, tx] = await Promise.all([
    supabase.from("banks").select("opening_balance").eq("id", input.bankId).single(),
    fetchAll<{ amount: unknown; type: unknown }>((a, b) =>
      supabase.from("transactions").select("amount,type").eq("bank_id", input.bankId).lte("occurred_on", input.date).order("id").range(a, b)
    ),
  ]);
  if (bankRes.error || !bankRes.data) throw new UserError("Conta não encontrada.");
  const opening = Number(bankRes.data.opening_balance) || 0;
  return Math.round((opening + sum(tx, (type) => (type === "income" ? 1 : -1))) * 100) / 100;
}

export type ImportResult = { imported: number; pending: number; transfers: number; installmentsCreated: number };

/**
 * Grava as linhas marcadas na revisão, num insert só (ou entra tudo, ou nada):
 *  • normal: um lançamento, revisado conforme a certeza da categoria;
 *  • installment: a parcela lida e as seguintes até a última, cada uma no fechamento da sua fatura;
 *    só a parcela lida carrega o "para revisar";
 *  • transfer: par de transferência entre a conta do extrato e a outra conta;
 *  • card_payment: pagamento de fatura saindo da conta, sempre para revisar;
 *  • card_cash: Pix no crédito, par de transferência que sai do cartão (entra na fatura) e entra na conta.
 *  • card_expense: gasto pago com o Pix no crédito, gravado no cartão (bank_id nulo).
 * Com `cardCycle`, grava antes o fechamento e o vencimento lidos no print da fatura.
 * O que vem de arquivo grava `source = 'ofx'` (a restrição do banco só aceita manual, ofx e pluggy).
 */
export async function importStatement(raw: unknown): Promise<ImportResult> {
  const { bankId, cardId, dueDate, rows, cardCycle } = parseInput(importStatementInput, raw);
  if ((bankId === null) === (cardId === null)) throw new UserError("Escolha a conta ou o cartão de destino.");
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");

  // Todo id que vem do navegador precisa ser do usuário: a chave estrangeira não passa pela RLS.
  const [bankRes, cardRes, catRes] = await Promise.all([
    supabase.from("banks").select("id,name").eq("user_id", userId),
    supabase.from("credit_cards").select("id").eq("user_id", userId),
    supabase.from("categories").select("id,kind").eq("user_id", userId),
  ]);
  if (bankRes.error) throw new Error(bankRes.error.message);
  if (cardRes.error) throw new Error(cardRes.error.message);
  if (catRes.error) throw new Error(catRes.error.message);
  const banks = new Map((bankRes.data ?? []).map((b) => [b.id as number, b.name as string]));
  const cardIds = new Set((cardRes.data ?? []).map((c) => c.id as number));
  const catKind = new Map((catRes.data ?? []).map((c) => [c.id as number, c.kind as string]));
  const bankName = (id: number) => {
    const name = banks.get(id);
    if (name === undefined) throw new UserError("Conta não encontrada.");
    return name;
  };
  const checkCat = (id: number | null, type: string) => {
    if (id !== null && catKind.get(id) !== type) throw new UserError("Categoria não encontrada.");
  };
  if (bankId !== null) bankName(bankId);

  let card: { closing_day: number | null; due_day: number | null } | null = null;
  if (cardId !== null) {
    const { data, error } = await supabase.from("credit_cards").select("closing_day,due_day").eq("id", cardId).single();
    if (error || !data) throw new UserError("Cartão não encontrado.");
    card = data as { closing_day: number | null; due_day: number | null };
  }
  if (cardCycle) {
    if (cardId === null) throw new UserError("O ciclo só vale para a fatura de um cartão.");
    const { error } = await supabase
      .from("credit_cards")
      .update({ closing_day: cardCycle.closingDay, due_day: cardCycle.dueDay })
      .eq("id", cardId)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    card = { closing_day: cardCycle.closingDay, due_day: cardCycle.dueDay };
  }

  const blank = {
    category_id: null as number | null,
    bank_id: bankId,
    card_id: cardId,
    is_card_payment: false,
    is_transfer: false,
    transfer_group: null as string | null,
    purchase_group: null as string | null,
    installments: 1,
    installment_no: 1,
    reviewed: true,
    source: "ofx" as const,
    user_id: userId,
  };
  const inserts: Record<string, unknown>[] = [];
  const result: ImportResult = { imported: 0, pending: 0, transfers: 0, installmentsCreated: 0 };

  for (const r of rows) {
    if (r.kind === "normal") {
      checkCat(r.categoryId, categoryKindOf({ type: r.type, card_id: cardId }));
      inserts.push({ ...blank, description: r.description, amount: r.amount, type: r.type, category_id: r.categoryId, occurred_on: r.date, reviewed: r.reviewed });
      result.imported += 1;
      if (!r.reviewed) result.pending += 1;
    } else if (r.kind === "installment") {
      if (!card || !dueDate) throw new UserError("Parcelas só entram pela fatura do cartão, com vencimento.");
      if (r.no > r.total) throw new UserError("Parcela inválida.");
      checkCat(r.categoryId, "expense");
      const dates = installmentDates(card, dueDate, r.no, r.total);
      const group = randomUUID();
      dates.forEach((date, i) => {
        const j = r.no + i;
        inserts.push({
          ...blank,
          description: `${r.description} (${j}/${r.total})`,
          amount: r.amount,
          type: "expense",
          category_id: r.categoryId,
          occurred_on: date,
          purchase_group: group,
          installments: r.total,
          installment_no: j,
          reviewed: i === 0 ? r.reviewed : true,
        });
      });
      result.imported += 1;
      if (!r.reviewed) result.pending += 1;
      result.installmentsCreated += dates.length - 1;
    } else if (r.kind === "transfer") {
      if (bankId === null) throw new UserError("Transferência só entra pelo extrato de uma conta.");
      if (r.otherBankId === bankId) throw new UserError("A transferência precisa ir para outra conta.");
      bankName(r.otherBankId);
      const from = r.direction === "out" ? bankId : r.otherBankId;
      const to = r.direction === "out" ? r.otherBankId : bankId;
      const t = {
        ...blank,
        card_id: null,
        description: `Transferência: ${bankName(from)} para ${bankName(to)}`,
        amount: r.amount,
        occurred_on: r.date,
        is_transfer: true,
        transfer_group: randomUUID(),
      };
      inserts.push({ ...t, type: "expense", bank_id: from }, { ...t, type: "income", bank_id: to });
      result.imported += 1;
      result.transfers += 1;
    } else if (r.kind === "card_expense") {
      // gasto da conta pago com o Pix no crédito: entra na fatura do cartão, não mexe na conta
      if (!cardIds.has(r.cardId)) throw new UserError("Cartão não encontrado.");
      checkCat(r.categoryId, "expense");
      inserts.push({ ...blank, description: r.description, amount: r.amount, type: "expense", category_id: r.categoryId, occurred_on: r.date, reviewed: r.reviewed, bank_id: null, card_id: r.cardId });
      result.imported += 1;
      if (!r.reviewed) result.pending += 1;
    } else if (r.kind === "card_cash") {
      // Pix no crédito: sai do cartão (entra na fatura) e entra na conta, como transferência (fora de Entrou e Saiu)
      const theCard = cardId ?? r.cardId;
      const theBank = bankId ?? r.bankId;
      if (theCard === null || theBank === null) throw new UserError("Escolha o cartão e a conta do Pix no crédito.");
      if (!cardIds.has(theCard)) throw new UserError("Cartão não encontrado.");
      bankName(theBank);
      const t = { ...blank, description: "Pix no crédito", amount: r.amount, occurred_on: r.date, is_transfer: true, transfer_group: randomUUID() };
      inserts.push({ ...t, type: "expense", bank_id: null, card_id: theCard }, { ...t, type: "income", bank_id: theBank, card_id: null });
      result.imported += 1;
      result.transfers += 1;
    } else {
      if (bankId === null) throw new UserError("Pagamento de fatura só entra pelo extrato de uma conta.");
      if (!cardIds.has(r.cardId)) throw new UserError("Cartão não encontrado.");
      inserts.push({ ...blank, description: r.description, amount: r.amount, type: "expense", card_id: r.cardId, is_card_payment: true, occurred_on: r.date, reviewed: false });
      result.imported += 1;
      result.pending += 1;
    }
  }

  if (inserts.length > MAX_INSERTS) throw new UserError("Importação grande demais. Divida o arquivo.");
  const { data, error } = await supabase.from("transactions").insert(inserts).select("id");
  if (error) throw new Error(error.message);
  await autoLinkBills(supabase, userId, (data ?? []).map((x) => x.id as number));
  revalidate();
  return result;
}
