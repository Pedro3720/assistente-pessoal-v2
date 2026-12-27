"use client";

import { useState, useRef } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, PillTabs, GLASS_FIELD, useSheetClose } from "@/components/immersive";
import { DateField } from "@/components/ui/date-field";
import { SelectMenu } from "@/components/ui/select-menu";
import { GlassCheckbox } from "@/components/ui/glass-checkbox";
import { createTransaction, createInstallmentPurchase, createTransfer } from "@/lib/actions/finance";
import { cycleWindow } from "@/lib/finance/billing-cycle";
import { shiftMonth, monthLabel } from "@/lib/dates";
import { parseBRL, formatBRL } from "@/lib/money";
import { MoneyInput } from "./money-input";
import { CategorySelect } from "./category-select";
import type { BankWithBalance, CardWithInvoice, Category } from "@/types/finance";
import { useDraft } from "@/hooks/use-draft";
import { uuid } from "@/lib/uuid";
import { useDesktopAutofocus } from "@/hooks/use-desktop-autofocus";
import { errorText } from "@/lib/errors";

type Tipo = "expense" | "income" | "transfer" | "card";

const DRAFT = "lancamento:novo";

/** Uma tentativa de salvar: o mesmo conteúdo reenviado usa a mesma chave, e o banco não grava duas vezes. */
type Attempt = { key: string; content: string };

const LABEL = "text-sm font-medium text-white/85";

/** Mês da fatura em que uma compra na data cai (procura o ciclo que contém a data). */
function invoiceMonthFor(card: CardWithInvoice, date: string): string | null {
  const [y, m] = date.split("-").map(Number);
  for (const off of [0, 1, 2]) {
    const ym = shiftMonth(y, m, off);
    const w = cycleWindow(card.closing_day, card.due_day, ym.year, ym.month);
    if (w && date >= w.start && date <= w.end) return monthLabel(ym.year, ym.month);
  }
  return null;
}

/** Novo lançamento: despesa, receita, transferência ou compra no cartão (com parcelas). */
export function TransactionFormSheet({
  banks,
  cards,
  categories,
  defaultDate,
  onClose,
}: {
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  categories: Category[];
  defaultDate: string;
  onClose: () => void;
}) {
  return (
    <GlassSheet title="Novo lançamento" onClose={onClose} footer={<SheetFooter secondary={{ label: "Cancelar", draft: DRAFT }} primary={{ label: "Salvar", icon: Check, type: "submit", form: "tx-form" }} />}>
      <Form banks={banks} cards={cards} categories={categories} defaultDate={defaultDate} />
    </GlassSheet>
  );
}

function Form({ banks, cards, categories, defaultDate }: { banks: BankWithBalance[]; cards: CardWithInvoice[]; categories: Category[]; defaultDate: string }) {
  const desktopFocus = useDesktopAutofocus();
  const close = useSheetClose();
  const [tipo, setTipo] = useState<Tipo>("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [bankId, setBankId] = useState(banks[0] ? String(banks[0].id) : "");
  const [toBankId, setToBankId] = useState("");
  const [cardId, setCardId] = useState(cards[0] ? String(cards[0].id) : "");
  const [parcelas, setParcelas] = useState("1");
  const [estorno, setEstorno] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const draft = useDraft(
    DRAFT,
    "",
    { tipo, description, amount, date, categoryId, bankId, toBankId, cardId, parcelas, estorno, attempt },
    (d) => {
      if (d.tipo) setTipo(d.tipo);
      if (d.description !== undefined) setDescription(d.description);
      if (d.amount !== undefined) setAmount(d.amount);
      if (d.date) setDate(d.date);
      if (d.categoryId !== undefined) setCategoryId(d.categoryId);
      if (d.bankId !== undefined) setBankId(d.bankId);
      if (d.toBankId !== undefined) setToBankId(d.toBankId);
      if (d.cardId !== undefined) setCardId(d.cardId);
      if (d.parcelas !== undefined) setParcelas(d.parcelas);
      if (d.estorno !== undefined) setEstorno(d.estorno);
      if (d.attempt !== undefined) setAttempt(d.attempt);
    }
  );

  /** A resposta pode se perder no caminho (sinal ruim) com o lançamento já gravado: tentar de novo não pode duplicar. */
  function attemptKey(): string {
    const content = JSON.stringify([tipo, description.trim(), value, date, categoryId, bankId, toBankId, cardId, parcelas, estorno]);
    if (attempt?.content === content) return attempt.key;
    const next = { key: uuid(), content };
    setAttempt(next);
    return next.key;
  }

  const kind = tipo === "income" ? "income" : "expense";
  const card = cards.find((c) => String(c.id) === cardId);
  const fatura = tipo === "card" && card ? invoiceMonthFor(card, date) : null;
  const value = parseBRL(amount);
  const nParcelas = Math.max(1, Math.min(48, Number(parcelas) || 1));
  const bankOptions = banks.map((b) => ({ value: String(b.id), label: b.name, icon: b.icon }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!description.trim() || !value || value <= 0) return toast.error("Preencha a descrição e um valor válido.");
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const key = attemptKey();
      if (tipo === "transfer") {
        if (!bankId || !toBankId) throw new Error("Escolha a conta de origem e a de destino.");
        await createTransfer({ description: description.trim(), amount: value, from_bank_id: Number(bankId), to_bank_id: Number(toBankId), occurred_on: date }, key);
      } else if (tipo === "card") {
        if (!cardId) throw new Error("Escolha o cartão.");
        // estorno: crédito no cartão (entrada com card_id), sempre à vista
        const input = { description: description.trim(), amount: value, type: estorno ? ("income" as const) : ("expense" as const), category_id: categoryId, bank_id: null, card_id: Number(cardId), is_card_payment: false, occurred_on: date };
        if (!estorno && nParcelas > 1) await createInstallmentPurchase({ ...input, installments: nParcelas }, key);
        else await createTransaction(input, key);
      } else {
        await createTransaction({ description: description.trim(), amount: value, type: tipo, category_id: categoryId, bank_id: bankId ? Number(bankId) : null, card_id: null, is_card_payment: false, occurred_on: date }, key);
      }
      draft.done();
      toast.success("Lançamento salvo.");
      close();
    } catch (err) {
      toast.error(errorText(err, "Erro ao salvar"));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <form id="tx-form" onSubmit={submit} className="space-y-4" aria-busy={saving}>
      <PillTabs<Tipo>
        label="Tipo de lançamento"
        value={tipo}
        onChange={(v) => { setTipo(v); setCategoryId(null); setEstorno(false); }}
        items={[
          { value: "expense", label: "Despesa" },
          { value: "income", label: "Receita" },
          { value: "transfer", label: "Transferência" },
          { value: "card", label: "Compra no cartão" },
        ]}
      />
      <label className="block space-y-1.5">
        <span className={LABEL}>Descrição</span>
        <input className={GLASS_FIELD} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={tipo === "transfer" ? "Ex.: reserva" : "Ex.: mercado"} autoFocus={desktopFocus} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5">
          <span className={LABEL}>{tipo === "card" && !estorno && nParcelas > 1 ? "Valor total" : "Valor"}</span>
          <MoneyInput value={amount} onChange={setAmount} />
        </label>
        <div className="space-y-1.5">
          <span className={LABEL}>Data</span>
          <DateField value={date} onChange={setDate} aria-label="Data" />
        </div>
      </div>

      {tipo === "transfer" ? (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5"><span className={LABEL}>De</span><SelectMenu value={bankId} options={bankOptions} onChange={setBankId} placeholder="Conta" /></div>
          <div className="space-y-1.5"><span className={LABEL}>Para</span><SelectMenu value={toBankId} options={bankOptions.filter((o) => o.value !== bankId)} onChange={setToBankId} placeholder="Conta" /></div>
        </div>
      ) : tipo === "card" ? (
        <>
          <div className={estorno ? "space-y-1.5" : "grid grid-cols-[minmax(0,1fr)_6rem] gap-3"}>
            <div className="space-y-1.5"><span className={LABEL}>Cartão</span><SelectMenu value={cardId} options={cards.map((c) => ({ value: String(c.id), label: c.name }))} onChange={setCardId} placeholder="Cartão" /></div>
            {!estorno && (
              <label className="block space-y-1.5">
                <span className={LABEL}>Parcelas</span>
                <input type="number" min={1} max={48} className={GLASS_FIELD} value={parcelas} onChange={(e) => setParcelas(e.target.value)} />
              </label>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm text-white/85">
            <GlassCheckbox checked={estorno} onChange={setEstorno} />
            É estorno (a loja devolveu e o valor abate a fatura)
          </label>
          {fatura && (
            <p className="text-xs text-white/60">
              {estorno ? "Abate a fatura de " : "Cai na fatura de "}
              {fatura.charAt(0).toUpperCase() + fatura.slice(1)}
              {!estorno && nParcelas > 1 && value > 0 ? `, ${nParcelas}x de ${formatBRL(value / nParcelas)}` : ""}.
            </p>
          )}
        </>
      ) : (
        <div className="space-y-1.5"><span className={LABEL}>Conta</span><SelectMenu value={bankId} options={bankOptions} onChange={setBankId} placeholder="Conta" /></div>
      )}

      {tipo !== "transfer" && (
        <div className="space-y-1.5">
          <span className={LABEL}>Categoria</span>
          <CategorySelect value={categoryId} categories={categories} kind={kind} onChange={setCategoryId} />
        </div>
      )}
    </form>
  );
}
