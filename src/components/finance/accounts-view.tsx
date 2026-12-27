"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { GlassCard, GlassEmpty, ListRow, HERO_GLASS } from "@/components/immersive";
import { EntityIcon } from "@/components/ui/entity-icon";
import { formatBRL } from "@/lib/money";
import { formatDateBR } from "@/lib/dates";
import { invoiceStatus } from "@/lib/finance/invoice-status";
import { cn } from "@/lib/utils";
import { financeHref } from "./finance-tabs";
import { AccountSheet, BankFormSheet } from "./account-sheet";
import { CardSheet } from "./card-sheet";
import { PayInvoiceSheet } from "./pay-invoice-sheet";
import { CardForm } from "./card-manager";
import { CardInvoiceRows } from "./card-invoice-rows";
import { CardInstallments } from "./card-installments";
import { CardForecast } from "./card-forecast";
import { ConnectBank } from "./connect-bank";
import { PluggyConnections } from "./pluggy-connections";
import type { InstallmentGroup } from "@/lib/finance/installments";
import type { ForecastRow } from "@/lib/finance/forecast";
import type { BankWithBalance, CardWithInvoice, Category, PluggyItem, Transaction } from "@/types/finance";

// Leitor de PDF, OFX e planilha: só baixa quando a pessoa abre a importação.
const ImportModal = dynamic(() => import("./import-modal").then((m) => m.ImportModal), { ssr: false });

type Open =
  | { kind: "bank"; bank: BankWithBalance }
  | { kind: "bank-form"; bank?: BankWithBalance }
  | { kind: "card"; card: CardWithInvoice }
  | { kind: "card-form"; card?: CardWithInvoice }
  | { kind: "pay"; card: CardWithInvoice; amount: number }
  | { kind: "import" }
  | null;

export function AccountsView({
  banks,
  cards,
  categories,
  pluggyItems,
  pluggyEnabled,
  cardPayments,
  invoiceRowsByCardId,
  installmentGroupsByCard,
  forecastByCard,
  offset,
}: {
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  categories: Category[];
  pluggyItems: PluggyItem[];
  pluggyEnabled: boolean;
  cardPayments: Transaction[];
  invoiceRowsByCardId: Record<number, Transaction[]>;
  installmentGroupsByCard: Record<number, InstallmentGroup[]>;
  forecastByCard: Record<number, ForecastRow[]>;
  offset: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<Open>(null);
  const total = banks.reduce((s, b) => s + b.balance, 0);
  const status = (c: CardWithInvoice) => invoiceStatus(c, cardPayments.filter((t) => t.card_id === c.id));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <GlassCard
        title="Contas"
        headerRight={<span className="text-sm font-semibold tabular-nums text-white">{formatBRL(total)}</span>}
        body="list"
      >
        {banks.length === 0 ? (
          <GlassEmpty text="Nenhuma conta ainda." />
        ) : (
          banks.map((b) => (
            <ListRow
              key={b.id}
              onClick={() => setOpen({ kind: "bank", bank: b })}
              leading={<span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-white/10"><EntityIcon value={b.icon} fallback="bank" size={18} /></span>}
              title={b.name}
              meta={b.is_auto ? `Automática${b.last_synced_at ? ` · ${formatDateBR(b.last_synced_at.slice(0, 10))}` : ""}` : "Manual"}
              trailing={<span className={cn("text-sm font-semibold tabular-nums", b.balance < 0 ? "text-red-300" : "text-white")}>{formatBRL(b.balance)}</span>}
            />
          ))
        )}
        <div className="flex flex-wrap gap-2 px-2 pb-2 pt-3">
          <button type="button" onClick={() => setOpen({ kind: "bank-form" })} className={HERO_GLASS}><Plus className="h-4 w-4" /> Nova conta</button>
          {pluggyEnabled && <ConnectBank />}
        </div>
        {pluggyEnabled && pluggyItems.length > 0 && <div className="px-2 pb-2"><PluggyConnections items={pluggyItems} /></div>}
      </GlassCard>

      <GlassCard title="Cartões" body="list">
        {cards.length === 0 ? (
          <GlassEmpty text="Nenhum cartão ainda." />
        ) : (
          cards.map((c) => {
            const st = status(c);
            const usedPct = c.credit_limit > 0 ? Math.min(100, (c.utilizado_total / c.credit_limit) * 100) : 0;
            const bankIcon = banks.find((b) => b.id === c.bank_id)?.icon;
            return (
              <ListRow
                key={c.id}
                onClick={() => setOpen({ kind: "card", card: c })}
                leading={<span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-white/10"><EntityIcon value={bankIcon} fallback="bank" size={18} /></span>}
                title={c.name}
                meta={
                  <span className="flex flex-col gap-1">
                    <span>{st.estado === "paga" ? "Fatura paga" : c.cycle_due ? `Vence ${formatDateBR(c.cycle_due)}` : "Sem vencimento"}</span>
                    <span className="flex items-center gap-2">
                      <span className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-white/75" style={{ width: `${usedPct}%` }} /></span>
                      <span className="text-[11px]">disp. {formatBRL(c.disponivel)}</span>
                    </span>
                  </span>
                }
                trailing={<span className="text-sm font-semibold tabular-nums text-white">{formatBRL(c.fatura_mes)}</span>}
              />
            );
          })
        )}
        <div className="px-2 pb-2 pt-3">
          <button type="button" onClick={() => setOpen({ kind: "card-form" })} className={HERO_GLASS}><Plus className="h-4 w-4" /> Novo cartão</button>
        </div>
      </GlassCard>

      {open?.kind === "bank" && (
        <AccountSheet
          bank={open.bank}
          onClose={() => setOpen(null)}
          onEdit={() => setOpen({ kind: "bank-form", bank: open.bank })}
          onImport={() => setOpen({ kind: "import" })}
          onStatement={() => router.push(financeHref("lancamentos", offset, { conta: `b${open.bank.id}` }))}
        />
      )}
      {open?.kind === "bank-form" && <BankFormSheet bank={open.bank} onClose={() => setOpen(null)} />}
      {open?.kind === "card" && (() => {
        const st = status(open.card);
        return (
          <CardSheet
            card={open.card}
            estado={st.estado}
            pago={st.pago}
            onClose={() => setOpen(null)}
            onPay={() => setOpen({ kind: "pay", card: open.card, amount: Math.max(open.card.fatura_mes - st.pago, 0) })}
            onEdit={() => setOpen({ kind: "card-form", card: open.card })}
          >
            <CardInvoiceRows
              transactions={invoiceRowsByCardId[open.card.id] ?? []}
              categories={categories}
              janela={open.card.cycle_start && open.card.cycle_end ? { start: open.card.cycle_start, end: open.card.cycle_end } : null}
            />
            <CardInstallments groups={installmentGroupsByCard[open.card.id] ?? []} />
            <CardForecast rows={forecastByCard[open.card.id] ?? []} />
          </CardSheet>
        );
      })()}
      {open?.kind === "card-form" && <CardForm banks={banks} card={open.card} onClose={() => setOpen(null)} />}
      {open?.kind === "pay" && <PayInvoiceSheet card={open.card} banks={banks} defaultAmount={open.amount} onClose={() => setOpen(null)} />}
      {open?.kind === "import" && <ImportModal banks={banks} cards={cards} categories={categories} onClose={() => setOpen(null)} />}
    </div>
  );
}
