import type { ParsedStatement } from "@/lib/parsers/pdf/types";
import type { ImportRowInput } from "@/lib/validation/finance";
import { normalizeText } from "./text";
import { suggestCategory, isCardPaymentText, type CategorizeContext, type CategorySource } from "./categorize";
import { isOwnTransfer } from "./own-transfer";
import { installmentDates, type DupCandidate } from "./import-plan";

type Kind = "income" | "expense";

/**
 * normal: lançamento comum; installment: parcela da fatura (cria as próximas); transfer: Pix entre as
 * próprias contas; card_payment: pagamento de fatura pela conta; invoice_payment: o pagamento da fatura
 * anterior que aparece dentro da fatura (fica de fora); card_cash: Pix no crédito (transferência do cartão para a
 * conta: o valor principal não é entrada nem gasto).
 */
export type RowKind = "normal" | "installment" | "transfer" | "card_payment" | "invoice_payment" | "card_cash";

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
  /** cartão do pagamento de fatura */
  cardId: number | null;
  skip: boolean;
  duplicate: boolean;
  /** compra ainda não confirmada no banco */
  pending: boolean;
  /** valor da compra parecida já gravada ("Possível duplicado"), ou null */
  nearDup: number | null;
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

/** Conta do banco do extrato (a outra ponta do Pix no crédito lido na fatura). */
function bankOf(st: ParsedStatement, banks: BankLite[]): number | null {
  return st.bank ? banks.find((b) => contains(b.name, st.bank!))?.id ?? null : null;
}

/** Transforma o que foi lido em linhas da revisão, já com tipo e categoria sugerida. */
export function classifyRows(st: ParsedStatement, ctx: CategorizeContext, banks: BankLite[], cards: CardLite[]): ImportRow[] {
  return st.txs.map((t) => {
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
    };
    if (t.cardCash) {
      return st.kind === "cartao"
        ? { ...base, type: "expense" as Kind, kind: "card_cash" as RowKind, otherBankId: bankOf(st, banks) }
        : { ...base, type: "income" as Kind, kind: "card_cash" as RowKind, cardId: defaultCardId(st, cards, banks) };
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
      if (boletoCard !== null || isCardPaymentText(t.description)) return { ...base, kind: "card_payment", cardId: boletoCard };
    }
    return { ...base, kind: "normal", ...withBankCategory(suggestCategory(t.description, type, ctx), type === "expense" ? t.bankCategory : null, ctx) };
  });
}

/** Categoria com certeza (entra revisada): regra, histórico ou escolhida na tela. */
export function isConfident(source: ImportRow["source"]): boolean {
  return source === "rule" || source === "history" || source === "manual";
}

/** A linha vai para "Para revisar" depois de importada. */
export function isPending(r: ImportRow): boolean {
  if (r.kind === "card_payment") return true;
  return (r.kind === "normal" || r.kind === "installment") && !isConfident(r.source);
}

/** Linhas no formato que `findDuplicateIds` compara. */
export function dupCandidates(
  rows: ImportRow[],
  plan: { card: { closing_day: number | null; due_day: number | null }; dueDate: string } | null = null
): DupCandidate[] {
  return rows
    .filter((r) => r.kind !== "invoice_payment")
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
    } else if (r.kind === "transfer") {
      const other = r.otherBankId ?? defaultOtherBankId;
      if (other === null) return { rows: [], error: "Escolha a outra conta das transferências." };
      out.push({ kind: "transfer", amount: r.amount, date: r.date, direction: r.type === "expense" ? "out" : "in", otherBankId: other });
    } else if (r.kind === "card_payment") {
      if (r.cardId === null) return { rows: [], error: "Escolha o cartão dos pagamentos de fatura." };
      out.push({ kind: "card_payment", description: r.description, amount: r.amount, date: r.date, cardId: r.cardId });
    } else if (r.kind === "card_cash") {
      if (r.type === "income") {
        if (r.cardId === null) return { rows: [], error: "Escolha o cartão dos Pix no crédito." };
        out.push({ kind: "card_cash", amount: r.amount, date: r.date, cardId: r.cardId, bankId: null });
      } else {
        if (r.otherBankId === null) return { rows: [], error: "Escolha a conta dos Pix no crédito." };
        out.push({ kind: "card_cash", amount: r.amount, date: r.date, cardId: null, bankId: r.otherBankId });
      }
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
