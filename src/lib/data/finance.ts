import { createClient } from "@/lib/supabase/server";
import { monthBounds, shiftMonth } from "@/lib/dates";
import { dueDate } from "@/lib/finance/billing-cycle";
import { buildCardInvoice } from "@/lib/finance/invoice";
import { monthTotals } from "@/lib/finance/month-totals";
import type { PaceTx } from "@/lib/finance/spend-pace";
import type { InstallmentRow } from "@/lib/finance/installments";
import type {
  Bank,
  BankWithBalance,
  CreditCard,
  CardWithInvoice,
  Category,
  Transaction,
  RecurringCandidate,
} from "@/types/finance";

const num = (v: unknown) => Number(v) || 0;

/**
 * Carrega tudo que a página de Finanças precisa para um mês e calcula
 * saldos de conta e faturas de cartão a partir do histórico completo.
 *
 * Invariantes (garantidas na escrita, ver actions/finance.ts):
 *  • Compra no cartão não afeta saldo do banco (bank_id fica NULL).
 *  • Pagamento de fatura (is_card_payment) abate a fatura e sai do banco.
 */
export async function getFinanceData(year: number, month: number) {
  const supabase = await createClient();
  const { start, end } = monthBounds(year, month);

  // Folga para as linhas da fatura: a janela do ciclo pode começar dois meses
  // antes do vencimento (cartão que fecha 25 e vence 10 tem a fatura de agosto
  // indo de 26/06 a 25/07), então três meses cobrem qualquer configuração.
  // É a mesma ideia da folga de getCardPayments, com um mês a mais porque ali
  // só interessa o pagamento, que acontece entre o fechamento e o vencimento.
  const cicloFrom = shiftMonth(year, month, -2);
  const { start: cycleFetchStart } = monthBounds(cicloFrom.year, cicloFrom.month);

  const [banksRes, cardsRes, catsRes, allTxRes, monthTxRes, cardTxRes] = await Promise.all([
    supabase.from("banks").select("*").order("name"),
    supabase.from("credit_cards").select("*").order("name"),
    supabase.from("categories").select("*").order("name"),
    supabase
      .from("transactions")
      .select("id,amount,type,bank_id,card_id,is_card_payment,occurred_on"),
    supabase
      .from("transactions")
      .select("*")
      .gte("occurred_on", start)
      .lte("occurred_on", end)
      .order("occurred_on", { ascending: false }),
    supabase
      .from("transactions")
      .select("*")
      .not("card_id", "is", null)
      .gte("occurred_on", cycleFetchStart)
      .lte("occurred_on", end)
      .order("occurred_on", { ascending: false }),
  ]);

  const err =
    banksRes.error ||
    cardsRes.error ||
    catsRes.error ||
    allTxRes.error ||
    monthTxRes.error ||
    cardTxRes.error;
  if (err) throw new Error(err.message);

  const banksRaw = (banksRes.data ?? []) as Bank[];
  const cardsRaw = (cardsRes.data ?? []) as CreditCard[];
  const categories = (catsRes.data ?? []) as Category[];
  const allTx = (allTxRes.data ?? []) as Pick<
    Transaction,
    "id" | "amount" | "type" | "bank_id" | "card_id" | "is_card_payment" | "occurred_on"
  >[];
  const monthTransactions = (monthTxRes.data ?? []) as Transaction[];
  // transações de cartão numa janela larga o bastante para o ciclo inteiro
  const cardTransactions = (cardTxRes.data ?? []) as Transaction[];

  const banks: BankWithBalance[] = banksRaw.map((b) => {
    let balance = num(b.opening_balance);
    for (const t of allTx) {
      if (t.bank_id !== b.id) continue;
      balance += t.type === "income" ? num(t.amount) : -num(t.amount);
    }
    return { ...b, balance };
  });

  // Fatura de cada cartão: valor, janela e linhas saem todos de buildCardInvoice
  // (lib/finance/invoice.ts). O mapa de linhas viaja junto com os cartões para
  // que a lista de movimentações da carteira mostre exatamente o que compõe o
  // valor do cabeçalho, em vez de refazer o filtro por conta própria.
  const invoiceRowsByCardId: Record<number, Transaction[]> = {};

  const cards: CardWithInvoice[] = cardsRaw.map((c) => {
    const fatura = buildCardInvoice(c, allTx, cardTransactions, year, month);
    invoiceRowsByCardId[c.id] = fatura.rows;

    const em_aberto = Math.max(fatura.utilizado - fatura.total, 0);
    const disponivel = num(c.credit_limit) - fatura.utilizado;

    return {
      ...c,
      invoice: fatura.total,
      fatura_mes: fatura.total,
      em_aberto,
      utilizado_total: fatura.utilizado,
      disponivel,
      cycle_start: fatura.window?.start ?? null,
      cycle_end: fatura.window?.end ?? null,
      cycle_due: dueDate(c.due_day, year, month),
    };
  });

  // "Entrou" e "Saiu": regra em lib/finance/month-totals.ts (Onda 25: só a compra conta; Onda 28b:
  // estorno no cartão abate o gasto e não é entrada). O cálculo da fatura fica em invoice.ts.
  const totals = monthTotals(monthTransactions);

  return {
    banks,
    cards,
    categories,
    monthTransactions,
    invoiceRowsByCardId,
    totals,
  };
}

export type FinanceData = Awaited<ReturnType<typeof getFinanceData>>;

/**
 * Pagamentos de fatura de cartão numa janela ampla o bastante para cobrir o
 * ciclo, que pode começar no mês anterior ao vencimento quando o cartão fecha
 * depois do dia de vencimento. Sem essa folga, uma fatura já paga apareceria
 * como fechada (ver invoiceStatus em lib/finance/invoice-status.ts).
 */
export async function getCardPayments(year: number, month: number): Promise<Transaction[]> {
  const supabase = await createClient();
  const prev = shiftMonth(year, month, -1);
  const { start } = monthBounds(prev.year, prev.month);
  const { end } = monthBounds(year, month);

  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("is_card_payment", true)
    .not("card_id", "is", null)
    .gte("occurred_on", start)
    .lte("occurred_on", end);

  if (error) throw new Error(error.message);
  return (data ?? []) as Transaction[];
}

/**
 * Todas as parcelas de compras parceladas no cartão (Task 10, Onda 19), sem
 * filtro de mês: para saber qual é a parcela atual de cada parcelamento e
 * quanto ainda falta, é preciso ver as parcelas futuras também, que não estão
 * em `monthTransactions` (esse só cobre o mês visualizado). Só as colunas
 * necessárias e só linhas de cartão com `purchase_group` preenchido, não a
 * tabela inteira.
 */
export async function getInstallmentRows(): Promise<InstallmentRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select("description,amount,card_id,purchase_group,installments,installment_no,occurred_on")
    .not("purchase_group", "is", null)
    .not("card_id", "is", null);
  if (error) throw new Error(error.message);
  return (data ?? []) as InstallmentRow[];
}

export type StatementEntry = Transaction & { balance: number };

/**
 * Extrato de uma conta: saldo de abertura do mês + lançamentos dia a dia
 * com saldo corrente. Só transações com bank_id = conta entram aqui
 * (compras no cartão têm bank_id NULL, então não aparecem — como deve ser).
 */
export async function getBankStatement(bankId: number, year: number, month: number) {
  const supabase = await createClient();
  const [bankRes, txRes] = await Promise.all([
    supabase.from("banks").select("*").eq("id", bankId).single(),
    supabase
      .from("transactions")
      .select("*")
      .eq("bank_id", bankId)
      .order("occurred_on", { ascending: true })
      .order("id", { ascending: true }),
  ]);
  if (bankRes.error) throw new Error(bankRes.error.message);
  if (txRes.error) throw new Error(txRes.error.message);

  const bank = bankRes.data as Bank;
  const tx = (txRes.data ?? []) as Transaction[];
  const { start, end } = monthBounds(year, month);
  const delta = (t: Transaction) =>
    t.type === "income" ? num(t.amount) : -num(t.amount);

  // saldo de abertura = saldo inicial + tudo antes do mês
  let opening = num(bank.opening_balance);
  for (const t of tx) if (t.occurred_on < start) opening += delta(t);

  // saldo corrente dentro do mês
  let running = opening;
  const byDay = new Map<string, StatementEntry[]>();
  for (const t of tx) {
    if (t.occurred_on < start || t.occurred_on > end) continue;
    running += delta(t);
    const arr = byDay.get(t.occurred_on) ?? [];
    arr.push({ ...t, balance: running });
    byDay.set(t.occurred_on, arr);
  }

  // agrupa por dia (mais recente primeiro; dentro do dia, mais recente em cima)
  const days = [...byDay.keys()]
    .sort((a, b) => b.localeCompare(a))
    .map((date) => ({ date, entries: [...byDay.get(date)!].reverse() }));

  let count = 0;
  for (const d of days) count += d.entries.length;

  return { bank, opening, closing: running, days, count };
}

export type BankStatement = Awaited<ReturnType<typeof getBankStatement>>;

// ─── Assinaturas ──────────────────────────────────────────

/** Normaliza a descrição para agrupar cobranças iguais. */
function normalizeDesc(desc: string): string {
  return desc
    .trim()
    .toLowerCase()
    .replace(/\s*\(\d+\/\d+\)\s*$/, "") // remove sufixo de parcela "(1/12)"
    .replace(/\s+/g, " ");
}

function median(nums: number[]): number {
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Valor que mais se repete (usado para o dia de cobrança). */
function mode(nums: number[]): number {
  const counts = new Map<number, number>();
  let best = nums[0];
  let bestCount = 0;
  for (const n of nums) {
    const c = (counts.get(n) ?? 0) + 1;
    counts.set(n, c);
    if (c > bestCount) {
      bestCount = c;
      best = n;
    }
  }
  return best;
}

type TxSlim = Pick<
  Transaction,
  "description" | "amount" | "occurred_on" | "category_id" | "bank_id" | "card_id"
>;

/** Deriva candidatos a conta recorrente a partir do histórico de despesas. */
function detectCandidates(txs: TxSlim[], existingNames: string[]): RecurringCandidate[] {
  const existingKeys = new Set(existingNames.map(normalizeDesc));

  type Group = {
    key: string;
    latestName: string;
    latestDate: string;
    latestAmount: number;
    latestCategory: number | null;
    latestBank: number | null;
    latestCard: number | null;
    months: Set<string>;
    days: number[];
    amounts: number[];
  };
  const groups = new Map<string, Group>();

  for (const t of txs) {
    const key = normalizeDesc(t.description);
    if (!key) continue;
    const amount = num(t.amount);
    const monthKey = t.occurred_on.slice(0, 7); // YYYY-MM
    const day = Number(t.occurred_on.slice(8, 10));
    let g = groups.get(key);
    if (!g) {
      g = {
        key,
        latestName: t.description.trim(),
        latestDate: t.occurred_on,
        latestAmount: amount,
        latestCategory: t.category_id,
        latestBank: t.bank_id,
        latestCard: t.card_id,
        months: new Set(),
        days: [],
        amounts: [],
      };
      groups.set(key, g);
    }
    g.months.add(monthKey);
    g.days.push(day);
    g.amounts.push(amount);
    if (t.occurred_on >= g.latestDate) {
      g.latestName = t.description.trim();
      g.latestDate = t.occurred_on;
      g.latestAmount = amount;
      g.latestCategory = t.category_id;
      g.latestBank = t.bank_id;
      g.latestCard = t.card_id;
    }
  }

  const out: RecurringCandidate[] = [];
  for (const g of groups.values()) {
    if (existingKeys.has(g.key)) continue;
    if (g.months.size < 3) continue;
    const med = median(g.amounts);
    const spread = Math.max(...g.amounts) - Math.min(...g.amounts);
    if (med <= 0 || spread > 0.15 * med) continue;
    out.push({
      key: g.key,
      name: g.latestName,
      amount: g.latestAmount,
      billing_day: mode(g.days),
      months: g.months.size,
      category_id: g.latestCategory,
      bank_id: g.latestBank,
      card_id: g.latestCard,
    });
  }
  out.sort((a, b) => b.months - a.months || b.amount - a.amount);
  return out.slice(0, 5);
}

/**
 * "Encontrados no histórico" de Próximos: despesas que se repetem em 3+ dos últimos 6 meses com
 * valor estável e que ainda não são contas cadastradas (existingNames = descrições das contas).
 */
export async function getRecurringCandidates(
  year: number,
  month: number,
  existingNames: string[]
): Promise<RecurringCandidate[]> {
  const supabase = await createClient();
  const from = shiftMonth(year, month, -5);
  const { start } = monthBounds(from.year, from.month);
  const { end } = monthBounds(year, month);
  const { data, error } = await supabase
    .from("transactions")
    .select("description,amount,occurred_on,category_id,bank_id,card_id")
    .eq("type", "expense")
    .eq("is_card_payment", false)
    .eq("is_transfer", false)
    .eq("installments", 1)
    .gte("occurred_on", start)
    .lte("occurred_on", end)
    .order("occurred_on", { ascending: true })
    .order("id", { ascending: true });
  if (error) return [];
  return detectCandidates((data ?? []) as TxSlim[], existingNames);
}

/** Lançamentos de um mês só com as colunas do ritmo do mês (linha do mês anterior no Resumo, Onda 29). */
export async function getMonthSpendRows(year: number, month: number): Promise<PaceTx[]> {
  const supabase = await createClient();
  const { start, end } = monthBounds(year, month);
  const { data, error } = await supabase
    .from("transactions")
    .select("amount,type,card_id,is_transfer,is_card_payment,occurred_on")
    .gte("occurred_on", start)
    .lte("occurred_on", end);
  if (error) throw new Error(error.message);
  return (data ?? []) as PaceTx[];
}
