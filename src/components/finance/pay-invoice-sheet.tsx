"use client";

import { useState, useRef } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, useSheetClose } from "@/components/immersive";
import { DateField } from "@/components/ui/date-field";
import { SelectMenu } from "@/components/ui/select-menu";
import { createTransaction } from "@/lib/actions/finance";
import { todayISO } from "@/lib/dates";
import { parseBRL } from "@/lib/money";
import { MoneyInput, toMoneyInput } from "./money-input";
import type { BankWithBalance, CardWithInvoice } from "@/types/finance";
import { useDraft } from "@/hooks/use-draft";
import { errorText } from "@/lib/errors";

const LABEL = "text-sm font-medium text-white/85";

/** Pagar a fatura: tira da conta e quita o cartão (is_card_payment). Não entra em "Saiu". */
export function PayInvoiceSheet({
  card,
  banks,
  defaultAmount,
  onClose,
}: {
  card: CardWithInvoice;
  banks: BankWithBalance[];
  defaultAmount: number;
  onClose: () => void;
}) {
  return (
    <GlassSheet title={`Pagar fatura ${card.name}`} onClose={onClose} footer={<SheetFooter secondary={{ label: "Cancelar", draft: `fatura:${card.id}` }} primary={{ label: "Pagar", icon: Check, type: "submit", form: "pay-invoice" }} />}>
      <Form card={card} banks={banks} defaultAmount={defaultAmount} />
    </GlassSheet>
  );
}

function Form({ card, banks, defaultAmount }: { card: CardWithInvoice; banks: BankWithBalance[]; defaultAmount: number }) {
  const close = useSheetClose();
  const [amount, setAmount] = useState(defaultAmount > 0 ? toMoneyInput(defaultAmount) : "");
  const [bankId, setBankId] = useState(String(card.bank_id ?? banks[0]?.id ?? ""));
  const [date, setDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const draft = useDraft(`fatura:${card.id}`, "", { amount, bankId, date }, (d) => {
    if (d.amount !== undefined) setAmount(d.amount);
    if (d.bankId !== undefined) setBankId(d.bankId);
    if (d.date) setDate(d.date);
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = parseBRL(amount);
    if (!value || value <= 0) return toast.error("Informe um valor válido.");
    if (!bankId) return toast.error("Escolha a conta que paga a fatura.");
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await createTransaction({
        description: `Pagamento fatura ${card.name}`, amount: value, type: "expense", category_id: null,
        bank_id: Number(bankId), card_id: card.id, is_card_payment: true, occurred_on: date,
      }, draft.retryKey());
      draft.done();
      toast.success("Fatura paga.");
      close();
    } catch (err) {
      toast.error(errorText(err, "Erro ao pagar"));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <form id="pay-invoice" onSubmit={submit} className="space-y-4" aria-busy={saving}>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5"><span className={LABEL}>Valor</span><MoneyInput value={amount} onChange={setAmount} /></label>
        <div className="space-y-1.5"><span className={LABEL}>Data</span><DateField value={date} onChange={setDate} aria-label="Data" /></div>
      </div>
      <div className="space-y-1.5">
        <span className={LABEL}>Pagar com</span>
        <SelectMenu value={bankId} options={banks.map((b) => ({ value: String(b.id), label: b.name, icon: b.icon }))} onChange={setBankId} placeholder="Conta" />
      </div>
      <p className="text-xs text-white/55">O pagamento tira o dinheiro da conta e quita o cartão. O gasto já contou nas compras.</p>
    </form>
  );
}
