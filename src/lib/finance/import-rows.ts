import type { ParsedStatement } from "@/lib/parsers/pdf/types";
import type { ImportRowInput } from "@/lib/validation/finance";
import { normalizeText } from "./text";
import { suggestCategory, isCardPaymentText, type CategorizeContext, type CategorySource } from "./categorize";
import { isOwnTransfer } from "./own-transfer";
import { installmentDates, type DupCandidate } from "./import-plan";
import { addDaysISO } from "@/lib/dates";

type Kind = "income" | "expense";

/**
 * normal: lançamento comum; installment: parcela da fatura (cria as próximas); transfer: Pix entre as
 * próprias contas; card_payment: pagamento de fatura pela conta; invoice_payment: o pagamento da fatura
 * anterior que aparece dentro da fatura (fica de fora); card_cash: Pix no crédito (transferência do cartão para a
 * conta: o valor principal não é entrada nem gasto); card_expense: gasto da conta pago com o Pix no crédito (vai para
 * a fatura do cartão); old_installment: parcela de compra antiga na fatura (data antes do período, sem número de parcela).
 */
export type RowKind = "normal" | "installment" | "transfer" | "card_payment" | "invoice_payment" | "card_cash" | "card_expense" | "old_installment";

/** Linha da tela de revisão. `amount` sempre positivo; o sentido está em `type`. */
export type ImportRow = {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: Kind;
  kind: RowKind;
  installment: { no: number; total: number } | null;
  categoryId: number | null;
  source: CategorySource | "manual";
  /** outra ponta da transferência; null usa a conta padrão */
  otherBankId: number | null;
  /** cartão do pagamento de fatura, do Pix no crédito ou do gasto que vai para o cartão */
  cardId: number | null;
  skip: boolean;
  duplicate: boolean;
  /** compra ainda não confirmada no banco */
  pending: boolean;
  /** valor da compra parecida já gravada ("Possível duplicado"), ou null */
  nearDup: number | null;
  /** veio do Pix no crédito (selo na revisão) */
  pixCredit: boolean;
  /** parcela de compra antiga: o que o usuário digitou em "parcela __ de __" e o fechamento desta fatura */
  parcel: { no: number | null; total: number | null; closingDate: string } | null;
};

type BankLite = { id: number; name: string };
type CardLite = { id: number; name: string; bank_id: number | null; last4: string | null };

const INVOICE_PAYMENT = ["pag boleto bancario", "pagamento on line", "pagamento online", "pagamento recebido", "pagamento efetuado"];

/** Crédito da fatura que é o pagamento da fatura anterior. */
export function isInvoicePaymentText(desc: string): boolean {
  const n = normalizeText(desc);
  return INVOICE_PAYMENT.some((k) => n.startsWith(k));
}

const contains = (hay: string, needle: string) => normalizeText(hay).includes(normalizeText(needle));

/** Conta pré-selecionada: a que tem o nome do banco do PDF; com uma conta só, ela. */
export function defaultBankId(st: ParsedStatement, banks: BankLite[]): number | null {
  // PDF de um banco conhecido só vai para a conta desse banco; sem ela, o usuário escolhe.
  if (st.bank) return banks.find((b) => contains(b.name, st.bank!))?.id ?? null;
  return banks.length === 1 ? banks[0].id : null;
}

/** Cartão pré-selecionado: pelos 4 últimos dígitos, depois pelo banco, depois o único cartão. */
export function defaultCardId(st: ParsedStatement, cards: CardLite[], banks: BankLite[]): number | null {
  const byLast4 = cards.find((c) => c.last4 && st.cardLast4.includes(c.last4));
  if (byLast4) return byLast4.id;
  if (st.bank) {
    const bankIds = banks.filter((b) => contains(b.name, st.bank!)).map((b) => b.id);
    const byBank = cards.filter((c) => (c.bank_id !== null && bankIds.includes(c.bank_id)) || contains(c.name, st.bank!));
    if (byBank.length === 1) return byBank[0].id;
    // fatura de um banco conhecido sem cartão dele: o usuário escolhe
    return null;
  }
  return cards.length === 1 ? cards[0].id : null;
}

/** "Pagamento de Titulo: BANCO BRADESCO S.A." paga a fatura do cartão cujo banco é o Bradesco. */
function cardForBoleto(desc: string, cards: CardLite[], banks: BankLite[]): number | null {
  if (!normalizeText(desc).startsWith("pagamento de titulo")) return null;
  const beneficiary = desc.slice(desc.indexOf(":") + 1);
  for (const c of cards) {
    const bank = banks.find((b) => b.id === c.bank_id);
    if (bank && contains(beneficiary, bank.name)) return c.id;
  }
  return null;
}

/** Sem regra e sem histórico, a categoria que o banco mostra vira sugestão quando o usuário tem uma com o mesmo nome. */
function withBankCategory(
  cat: { categoryId: number | null; source: CategorySource },
  bankCategory: string | null | undefined,
  ctx: CategorizeContext
): { categoryId: number | null; source: CategorySource } {
  if (!bankCategory || cat.source === "rule" || cat.source === "history") return cat;
  const hit = ctx.categories.find((c) => c.kind === "expense" && normalizeText(c.name) === normalizeText(bankCategory));
  return hit ? { categoryId: hit.id, source: "keyword" } : cat;
}

/**
 * Pix no crédito no extrato da conta: o crédito liberado e a saída de mesmo valor (no mesmo dia ou no seguinte)
 * viram um gasto só, no cartão. A conta não muda (entrou e saiu o mesmo valor). Sem saída que case, o crédito
 * liberado fica como transferência do cartão para a conta.
 */
function pairPixCredit(rows: ImportRow[]): ImportRow[] {
  const used = new Set<string>();
  const absorbed = new Set<string>();
  const out = rows.map((r) => ({ ...r }));
  for (const c of out) {
    if (c.kind !== "card_cash" || c.type !== "income") continue;
    const next = addDaysISO(c.date, 1);
    const hit = out.find(
      (r) =>
        r.kind === "normal" &&
        r.type === "expense" &&
        !used.has(r.id) &&
        Math.round(r.amount * 100) === Math.round(c.amount * 100) &&
        (r.date === c.date || r.date === next)
    );
    if (!hit) continue;
    used.add(hit.id);
    absorbed.add(c.id);
    hit.kind = "card_expense";
    hit.cardId = c.cardId;
    hit.pixCredit = true;
  }
  return out.filter((r) => !absorbed.has(r.id));
}

/** Transforma o que foi lido em linhas da revisão, já com tipo e categoria sugerida. */
export function classifyRows(st: ParsedStatement, ctx: CategorizeContext, banks: BankLite[], cards: CardLite[]): ImportRow[] {
  const rows = st.txs.map((t): ImportRow => {
    const type: Kind = t.amount >= 0 ? "income" : "expense";
    const base = {
      id: t.id,
      date: t.date,
      description: t.description,
      amount: Math.abs(t.amount),
      type,
      installment: null,
      categoryId: null,
      source: "none" as CategorySource | "manual",
      otherBankId: null,
      cardId: null,
      skip: false,
      duplicate: false,
      pending: t.pending === true,
      nearDup: null,
      pixCredit: false,
      parcel: null,
    };
    if (t.cardCash) {
      // na fatura é o gasto em si (o Pix pago com o crédito); na conta, o crédito liberado (par resolvido em pairPixCredit)
      if (st.kind === "cartao")
        return { ...base, type: "expense", kind: "normal", pixCredit: true, ...withBankCategory(suggestCategory(t.description, "expense", ctx), t.bankCategory, ctx) };
      return { ...base, type: "income", kind: "card_cash", cardId: defaultCardId(st, cards, banks) };
    }
    if (st.kind === "cartao") {
      if (type === "income" && isInvoicePaymentText(t.description)) return { ...base, kind: "invoice_payment", skip: true };
      // na fatura tudo usa categoria de despesa: o crédito (estorno) abate a categoria da compra
      const cat = withBankCategory(suggestCategory(t.description, "expense", ctx), t.bankCategory, ctx);
      if (t.installment && type === "expense") {
        // sem vencimento não dá para pôr as parcelas nas faturas certas: entra só esta, com o número na descrição
        if (!st.dueDate) return { ...base, description: `${t.description} (${t.installment.no}/${t.installment.total})`, kind: "normal", ...cat };
        return { ...base, kind: "installment", installment: t.installment, ...cat };
      }
      return { ...base, kind: "normal", ...cat };
    }
    if (isOwnTransfer(t.description, st.holder)) return { ...base, kind: "transfer" };
    if (type === "expense") {
      const boletoCard = cardForBoleto(t.description, cards, banks);
      if (boletoCard !== null) return { ...base, kind: "card_payment", cardId: boletoCard };
      // "Pagamento Fatura" no extrato de um banco conhecido paga o cartão desse banco, quando é o único dele
      if (isCardPaymentText(t.description)) return { ...base, kind: "card_payment", cardId: st.bank ? defaultCardId(st, cards, banks) : null };
    }
    return { ...base, kind: "normal", ...withBankCategory(suggestCategory(t.description, type, ctx), type === "expense" ? t.bankCategory : null, ctx) };
  });
  return st.kind === "conta" ? pairPixCredit(rows) : rows;
}

/** Categoria com certeza (entra revisada): regra, histórico ou escolhida na tela. */
export function isConfident(source: ImportRow["source"]): boolean {
  return source === "rule" || source === "history" || source === "manual";
}

/** A linha vai para "Para revisar" depois de importada. */
export function isPending(r: ImportRow): boolean {
  if (r.kind === "card_payment") return true;
  return (r.kind === "normal" || r.kind === "installment" || r.kind === "card_expense" || r.kind === "old_installment") && !isConfident(r.source);
}

/** Linhas no formato que `findDuplicateIds` compara. */
export function dupCandidates(
  rows: ImportRow[],
  plan: { card: { closing_day: number | null; due_day: number | null }; dueDate: string } | null = null
): DupCandidate[] {
  return rows
    // a parcela antiga é conferida por findOldInstallmentDups (old-installment.ts)
    .filter((r) => r.kind !== "invoice_payment" && r.kind !== "old_installment")
    .map((r) => ({
      id: r.id,
      amount: r.amount,
      type: r.type,
      date: r.date,
      installment: r.installment,
      transfer: r.kind === "transfer" || r.kind === "card_cash",
      expectedDate: r.installment && plan ? installmentDates(plan.card, plan.dueDate, r.installment.no, r.installment.no)[0] : null,
    }));
}

/** Linhas de um extrato de conta que gravam no cartão, comparadas com o que já está no cartão como gasto comum. */
export function cardSideCandidates(rows: ImportRow[]): DupCandidate[] {
  return rows
    .filter((r) => r.kind === "card_expense" || (r.kind === "card_cash" && r.type === "income"))
    .map((r) => ({ id: r.id, amount: r.amount, type: "expense" as const, date: r.date, installment: null, transfer: false, expectedDate: null }));
}

/** Linhas marcadas no formato do servidor, ou a mensagem do que falta escolher. */
export function toPayloadRows(rows: ImportRow[], defaultOtherBankId: number | null): { rows: ImportRowInput[]; error: string | null } {
  const out: ImportRowInput[] = [];
  for (const r of rows) {
    if (r.skip || r.kind === "invoice_payment") continue;
    // sem categoria nunca sai de "Para revisar", mesmo que o usuário tenha mexido na linha
    const reviewed = isConfident(r.source) && r.categoryId !== null;
    if (r.kind === "normal" || (r.kind === "installment" && !r.installment)) {
      out.push({ kind: "normal", description: r.description, amount: r.amount, type: r.type, date: r.date, categoryId: r.categoryId, reviewed });
    } else if (r.kind === "installment" && r.installment) {
      out.push({ kind: "installment", description: r.description, amount: r.amount, date: r.date, categoryId: r.categoryId, reviewed, no: r.installment.no, total: r.installment.total });
    } else if (r.kind === "old_installment") {
      const p = r.parcel;
      if (!p) continue;
      if (p.no === null && p.total === null) {
        // sem número: só a parcela desta fatura, na data de fechamento
        out.push({ kind: "normal", description: `${r.description} (parcela)`, amount: r.amount, type: "expense", date: p.closingDate, categoryId: r.categoryId, reviewed });
      } else if (p.no !== null && p.total !== null && p.total >= 2 && p.no >= 1 && p.no <= p.total) {
        out.push({ kind: "installment", description: r.description, amount: r.amount, date: r.date, categoryId: r.categoryId, reviewed, no: p.no, total: p.total });
      } else {
        return { rows: [], error: "Confira a parcela das compras antigas: preencha parcela e total, ou deixe os dois vazios." };
      }
    } else if (r.kind === "transfer") {
      const other = r.otherBankId ?? defaultOtherBankId;
      if (other === null) return { rows: [], error: "Escolha a outra conta das transferências." };
      out.push({ kind: "transfer", amount: r.amount, date: r.date, direction: r.type === "expense" ? "out" : "in", otherBankId: other });
    } else if (r.kind === "card_payment") {
      if (r.cardId === null) return { rows: [], error: "Escolha o cartão dos pagamentos de fatura." };
      out.push({ kind: "card_payment", description: r.description, amount: r.amount, date: r.date, cardId: r.cardId });
    } else if (r.kind === "card_expense") {
      if (r.cardId === null) return { rows: [], error: "Escolha o cartão do Pix no crédito." };
      out.push({ kind: "card_expense", description: r.description, amount: r.amount, date: r.date, categoryId: r.categoryId, reviewed, cardId: r.cardId });
    } else if (r.kind === "card_cash") {
      if (r.cardId === null) return { rows: [], error: "Escolha o cartão dos Pix no crédito." };
      out.push({ kind: "card_cash", amount: r.amount, date: r.date, cardId: r.cardId, bankId: null });
    }
  }
  return { rows: out, error: null };
}

/** Sugestão de fechamento e vencimento lida no print; marcada quando o cartão ainda não tem os dias. Null quando nada muda. */
export function cycleChange(
  card: { closing_day: number | null; due_day: number | null },
  cycle: { closingDay: number; dueDay: number } | null | undefined
): { closingDay: number; dueDay: number; checked: boolean } | null {
  if (!cycle) return null;
  if (card.closing_day === cycle.closingDay && card.due_day === cycle.dueDay) return null;
  return { ...cycle, checked: card.closing_day === null && card.due_day === null };
}
