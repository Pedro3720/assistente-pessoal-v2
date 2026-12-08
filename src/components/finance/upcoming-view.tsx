"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, CreditCard, Undo2, Check, Sparkles, ArrowDownLeft, ArrowUpRight, Wallet } from "lucide-react";
import { toast } from "sonner";
import { GlassCard, GlassEmpty, ListRow, DateTile, StatStrip, StatCard, HERO_GLASS, useConfirm } from "@/components/immersive";
import { EntityIcon } from "@/components/ui/entity-icon";
import { unpayBill, createBill } from "@/lib/actions/bills";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";
import { cardLabel } from "@/lib/finance/card-label";
import { BillFormSheet, type BillDraft } from "./bill-form-sheet";
import { financeHref } from "./finance-tabs";
import { PayBillSheet } from "./pay-bill-sheet";
import { PayInvoiceSheet } from "./pay-invoice-sheet";
import type { Bill, BillOccurrence, BankWithBalance, CardWithInvoice, Category, OccurrenceStatus, RecurringCandidate } from "@/types/finance";

const STATUS: Record<OccurrenceStatus, { label: string; cls: string }> = {
  paid: { label: "Pago", cls: "bg-emerald-400/15 text-emerald-200" },
  late: { label: "Atrasado", cls: "bg-red-400/15 text-red-200" },
  soon: { label: "Vence logo", cls: "bg-amber-400/15 text-amber-200" },
  open: { label: "A vencer", cls: "bg-white/10 text-white/70" },
};
const REPEAT = { once: "Uma vez", monthly: "Mensal", yearly: "Anual", invoice: "Fatura" } as const;

type Open =
  | { kind: "form"; bill?: Bill; draft?: BillDraft }
  | { kind: "pay"; occ: BillOccurrence }
  | { kind: "invoice"; card: CardWithInvoice }
  | null;

/** Aba Próximos: contas a pagar e receber do mês, faturas dos cartões e o que foi achado no histórico. */
export function UpcomingView({
  occurrences,
  bills,
  candidates,
  balanceToday,
  categories,
  banks,
  cards,
  year,
  month,
  offset,
  defaultDate,
}: {
  occurrences: BillOccurrence[];
  bills: Bill[];
  candidates: RecurringCandidate[];
  balanceToday: number;
  categories: Category[];
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  year: number;
  month: number;
  /** meses de distância do mês atual (para manter o mês nos links) */
  offset: number;
  /** hoje no mês atual; dia 01 nos outros meses (mesma regra do Novo lançamento) */
  defaultDate: string;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [open, setOpen] = useState<Open>(null);
  const [busyKeys, setBusyKeys] = useState<Set<string>>(new Set());
  const mm = String(month).padStart(2, "0");

  const pendentes = occurrences.filter((o) => o.status !== "paid");
  const aPagar = pendentes.filter((o) => o.type === "expense").reduce((s, o) => s + o.amount, 0);
  const aReceber = pendentes.filter((o) => o.type === "income").reduce((s, o) => s + o.amount, 0);
  const previsto = balanceToday + aReceber - aPagar;

  async function undo(o: BillOccurrence) {
    if (o.bill_id === null) return;
    if (!(await confirm({ title: "Desfazer", message: `Voltar "${o.description}" para em aberto? O lançamento ligado continua existindo.`, confirmLabel: "Desfazer" }))) return;
    try {
      await unpayBill(o.bill_id, o.date);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao desfazer");
    }
  }

  async function addCandidate(c: RecurringCandidate) {
    if (busyKeys.has(c.key)) return;
    setBusyKeys((s) => new Set(s).add(c.key));
    const last = new Date(year, month, 0).getDate();
    try {
      await createBill({
        description: c.name, amount: c.amount, type: "expense", category_id: c.category_id,
        bank_id: c.card_id ? null : c.bank_id, card_id: c.card_id, repeat: "monthly",
        due_date: `${year}-${mm}-${String(Math.min(c.billing_day, last)).padStart(2, "0")}`, active: true,
      });
      toast.success(`"${c.name}" virou conta mensal.`);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao adicionar");
    } finally {
      setBusyKeys((s) => {
        const n = new Set(s);
        n.delete(c.key);
        return n;
      });
    }
  }

  function originOf(o: BillOccurrence): string {
    if (o.card_id) {
      const name = cards.find((c) => c.id === o.card_id)?.name;
      return name ? cardLabel(name) : "Cartão";
    }
    return banks.find((b) => b.id === o.bank_id)?.name ?? "";
  }

  return (
    <div className="space-y-4">
      <StatStrip cols={3}>
        <StatCard icon={ArrowUpRight} label="A pagar" value={aPagar} currency />
        <StatCard icon={ArrowDownLeft} label="A receber" value={aReceber} currency />
        <StatCard icon={Wallet} label="Saldo previsto" value={previsto} currency hint="Saldo de hoje + a receber - a pagar" tone={previsto < 0 ? "text-red-300" : undefined} />
      </StatStrip>

      <GlassCard
        title="Contas do mês"
        headerRight={<button type="button" onClick={() => setOpen({ kind: "form" })} className={HERO_GLASS}><Plus className="h-4 w-4" /> Nova conta</button>}
        body="list"
      >
        {occurrences.length === 0 ? (
          <GlassEmpty lottie="/lottie/empty-finance.lottie" text="Nada para pagar ou receber neste mês." />
        ) : (
          occurrences.map((o) => {
            const cat = categories.find((c) => c.id === o.category_id);
            const paid = o.status === "paid";
            const card = o.kind === "invoice" ? cards.find((c) => c.id === o.card_id) : undefined;
            return (
              <ListRow
                key={o.key}
                onClick={() => {
                  if (o.kind === "invoice") router.push(financeHref("contas", offset));
                  else {
                    const bill = bills.find((b) => b.id === o.bill_id);
                    if (bill) setOpen({ kind: "form", bill });
                  }
                }}
                leading={
                  <div className="flex items-center gap-2">
                    <DateTile date={o.date} />
                    <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white sm:grid">
                      {o.kind === "invoice" ? <CreditCard className="h-4 w-4" /> : <EntityIcon value={cat?.icon ?? "tag"} size={16} />}
                    </span>
                  </div>
                }
                title={o.description}
                meta={
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS[o.status].cls)}>
                      {paid && o.type === "income" ? "Recebido" : STATUS[o.status].label}
                      {paid && o.payment?.auto ? " (sozinho)" : ""}
                    </span>
                    <span>{REPEAT[o.repeat]}{originOf(o) ? ` · ${originOf(o)}` : ""}</span>
                  </span>
                }
                trailingInteractive
                trailing={
                  <div className="flex items-center gap-2">
                    {paid ? (
                      o.kind === "bill" && (
                        <button type="button" aria-label="Desfazer" onClick={(e) => { e.stopPropagation(); undo(o); }} className="grid h-8 w-8 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white">
                          <Undo2 className="h-4 w-4" />
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (o.kind === "invoice") {
                            if (card) setOpen({ kind: "invoice", card });
                            else toast.error("Cartão da fatura não encontrado.");
                          } else setOpen({ kind: "pay", occ: o });
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/25"
                      >
                        <Check className="h-3.5 w-3.5" /> {o.type === "income" ? "Recebi" : "Paguei"}
                      </button>
                    )}
                    <span className={cn("text-sm font-semibold tabular-nums", o.type === "income" ? "text-emerald-300" : "text-white", paid && "opacity-60")}>
                      {formatBRL(o.amount)}
                    </span>
                  </div>
                }
              />
            );
          })
        )}
      </GlassCard>

      {candidates.length > 0 && (
        <GlassCard title={<span className="flex items-center gap-2"><Sparkles className="h-4 w-4" /> Encontrados no histórico</span>} body="list">
          {candidates.map((c) => (
            <ListRow
              key={c.key}
              title={c.name}
              meta={`Apareceu em ${c.months} meses · dia ${c.billing_day}`}
              trailingInteractive
              trailing={
                <div className="flex items-center gap-2">
                  <span className="text-sm tabular-nums text-white/80">{formatBRL(c.amount)}</span>
                  <button type="button" disabled={busyKeys.has(c.key)} onClick={() => addCandidate(c)} className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-50">
                    <Plus className="h-3.5 w-3.5" /> Adicionar
                  </button>
                </div>
              }
            />
          ))}
        </GlassCard>
      )}

      {open?.kind === "form" && (
        <BillFormSheet bill={open.bill} draft={open.draft} defaultDate={defaultDate} categories={categories} banks={banks} cards={cards} onClose={() => setOpen(null)} />
      )}
      {open?.kind === "pay" && <PayBillSheet occ={open.occ} onClose={() => setOpen(null)} />}
      {open?.kind === "invoice" && <PayInvoiceSheet card={open.card} banks={banks} defaultAmount={open.card.fatura_mes} onClose={() => setOpen(null)} />}
    </div>
  );
}
