import { redirect } from "next/navigation";
import { getFinanceData, getCardPayments, getBankStatement, getInstallmentRows, getRecurringCandidates, getMonthSpendRows } from "@/lib/data/finance";
import { getPluggyItems } from "@/lib/data/pluggy";
import { getBillsMonth } from "@/lib/data/bills";
import { pluggyConfigurada } from "@/lib/pluggy/client";
import { buildInstallmentGroups } from "@/lib/finance/installments";
import { buildCardForecast } from "@/lib/finance/forecast";
import { getPendingReview, getCategoryRules } from "@/lib/data/review";
import { currentYearMonth, shiftMonth, monthLabel, monthBounds, todayISO } from "@/lib/dates";
import { invoiceOccurrence } from "@/lib/finance/bills";
import { invoiceStatus } from "@/lib/finance/invoice-status";
import { categoryTotals } from "@/lib/finance/category-totals";
import { spendPace, daysInMonth } from "@/lib/finance/spend-pace";
import { GlassError } from "@/components/immersive";
import { FinanceHeader } from "@/components/finance/finance-header";
import { FinanceTabs, type Aba } from "@/components/finance/finance-tabs";
import { SummaryView } from "@/components/finance/summary-view";
import { TransactionsView } from "@/components/finance/transactions-view";
import { AccountsView } from "@/components/finance/accounts-view";
import { UpcomingView } from "@/components/finance/upcoming-view";
import { loadErrorText } from "@/lib/load-error";

const ABAS: readonly Aba[] = ["resumo", "lancamentos", "contas", "proximos"];
/** Endereços antigos (Onda 19 a 24) continuam funcionando. */
const LEGADO: Record<string, Aba> = {
  visao: "resumo",
  transacoes: "lancamentos",
  cartoes: "contas",
  agendadas: "proximos",
  recorrentes: "proximos",
};

export default async function FinancasPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string; conta?: string; aba?: string; new?: string }>;
}) {
  const sp = await searchParams;
  if (sp.aba && LEGADO[sp.aba]) {
    const p = new URLSearchParams({ aba: LEGADO[sp.aba] });
    if (sp.m) p.set("m", sp.m);
    if (sp.conta) p.set("conta", sp.conta);
    if (sp.new) p.set("new", sp.new);
    redirect(`/financas?${p.toString()}`);
  }
  const aba: Aba = ABAS.includes(sp.aba as Aba) ? (sp.aba as Aba) : "resumo";
  const offset = Number(sp.m) || 0; // meses futuros continuam permitidos

  const { year: cy, month: cm } = currentYearMonth();
  const { year, month } = shiftMonth(cy, cm, offset);
  const today = todayISO();
  const label = monthLabel(year, month);
  const defaultDate = offset === 0 ? today : `${year}-${String(month).padStart(2, "0")}-01`;

  let data: Awaited<ReturnType<typeof getFinanceData>>;
  let now: Awaited<ReturnType<typeof getFinanceData>>;
  try {
    data = await getFinanceData(year, month);
    // Tenho, Devo e Sobra são sempre de hoje, mesmo olhando outro mês
    now = offset === 0 ? data : await getFinanceData(cy, cm);
  } catch (e) {
    return <GlassError title="Finanças" heading="Não foi possível carregar Finanças" message={loadErrorText(e)} />;
  }

  const [pending, rules, todayCardPayments] = await Promise.all([
    getPendingReview().catch(() => []),
    getCategoryRules().catch(() => []),
    getCardPayments(cy, cm).catch(() => []),
  ]);

  let body: React.ReactNode;
  if (aba === "resumo") {
    const tenho = now.banks.reduce((s, b) => s + b.balance, 0);
    const devo = now.cards.reduce((s, c) => s + Math.max(c.utilizado_total, 0), 0);
    const faturaAtual = now.cards
      .filter((c) => invoiceStatus(c, todayCardPayments.filter((t) => t.card_id === c.id), today).estado !== "paga")
      .reduce((s, c) => s + c.fatura_mes, 0);
    // ritmo do mês (Onda 29): até hoje no mês atual, o mês inteiro nos outros; o mês anterior é a comparação
    const prevYm = shiftMonth(year, month, -1);
    const prevRows = await getMonthSpendRows(prevYm.year, prevYm.month).catch(() => null);
    const totalDays = daysInMonth(year, month);
    const lastDay = offset === 0 ? Number(today.slice(8, 10)) : totalDays;
    const pace = spendPace(data.monthTransactions, year, month, lastDay);
    const prevPace = prevRows ? spendPace(prevRows, prevYm.year, prevYm.month, daysInMonth(prevYm.year, prevYm.month)) : null;
    body = (
      <SummaryView
        tenho={tenho}
        devo={devo}
        faturaAtual={faturaAtual}
        entrou={data.totals.income}
        saiu={data.totals.expense}
        categories={categoryTotals(data.monthTransactions, data.categories)}
        monthLabel={label}
        pace={pace}
        prevPace={prevPace}
        totalDays={totalDays}
        isCurrentMonth={offset === 0}
        offset={offset}
      />
    );
  } else if (aba === "lancamentos") {
    const conta = sp.conta && /^[bc]\d+$/.test(sp.conta) ? sp.conta : null;
    const statement = conta?.startsWith("b")
      ? await getBankStatement(Number(conta.slice(1)), year, month).catch(() => null)
      : null;
    body = (
      <TransactionsView
        transactions={data.monthTransactions}
        pending={pending}
        categories={data.categories}
        banks={data.banks}
        cards={data.cards}
        statement={statement}
        conta={conta}
        offset={offset}
      />
    );
  } else if (aba === "proximos") {
    const [billsMonth, cardPayments] = await Promise.all([
      getBillsMonth(year, month, today),
      getCardPayments(year, month).catch(() => []),
    ]);
    const candidates = await getRecurringCandidates(year, month, billsMonth.bills.map((b) => b.description));
    const invoices = data.cards
      .map((c) =>
        invoiceOccurrence(c, invoiceStatus(c, cardPayments.filter((t) => t.card_id === c.id), today).estado === "paga", today)
      )
      .filter((o): o is NonNullable<typeof o> => o !== null);
    const occurrences = [...billsMonth.occurrences, ...invoices].sort(
      (a, b) => a.date.localeCompare(b.date) || a.description.localeCompare(b.description)
    );
    body = (
      <UpcomingView
        occurrences={occurrences}
        bills={billsMonth.bills}
        candidates={candidates}
        balanceToday={now.banks.reduce((s, b) => s + b.balance, 0)}
        categories={data.categories}
        banks={data.banks}
        cards={data.cards}
        year={year}
        month={month}
        offset={offset}
        defaultDate={defaultDate}
      />
    );
  } else {
    const [pluggyItems, cardPayments, installmentRows, billsMonth] = await Promise.all([
      getPluggyItems().catch(() => []),
      getCardPayments(year, month).catch(() => []),
      getInstallmentRows().catch(() => []),
      getBillsMonth(year, month, today),
    ]);
    const monthEnd = monthBounds(year, month).end;
    const installmentGroupsByCard = buildInstallmentGroups(
      installmentRows,
      Object.fromEntries(data.cards.map((c) => [c.id, c.cycle_end ?? monthEnd]))
    );
    // contas mensais pagas no cartão entram na previsão das próximas faturas (antes: assinaturas)
    const monthlyOnCard = billsMonth.bills
      .filter((b) => b.repeat === "monthly" && b.type === "expense" && b.card_id)
      .map((b) => ({ amount: b.amount, billing_day: Number(b.due_date.slice(8, 10)), card_id: b.card_id, active: b.active }));
    const forecastByCard = Object.fromEntries(
      data.cards.map((c) => [c.id, buildCardForecast(c.id, c.closing_day, c.due_day, installmentRows, monthlyOnCard, year, month)])
    );
    body = (
      <AccountsView
        banks={data.banks}
        cards={data.cards}
        categories={data.categories}
        pluggyItems={pluggyItems}
        pluggyEnabled={pluggyConfigurada()}
        cardPayments={cardPayments}
        invoiceRowsByCardId={data.invoiceRowsByCardId}
        installmentGroupsByCard={installmentGroupsByCard}
        forecastByCard={forecastByCard}
        offset={offset}
      />
    );
  }

  return (
    <div className="space-y-5">
      <FinanceHeader
        monthLabel={label}
        offset={offset}
        banks={data.banks}
        cards={data.cards}
        categories={data.categories}
        rules={rules}
        defaultDate={defaultDate}
      />
      <FinanceTabs aba={aba} offset={offset} pending={pending.length} />
      {body}
    </div>
  );
}
