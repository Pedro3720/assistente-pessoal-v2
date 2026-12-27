"use client";

import { useState, useRef } from "react";
import { Check, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, PillTabs, GLASS_FIELD, useConfirm, useSheetClose } from "@/components/immersive";
import { DateField } from "@/components/ui/date-field";
import { GlassCheckbox } from "@/components/ui/glass-checkbox";
import { SelectMenu } from "@/components/ui/select-menu";
import { createBill, updateBill, deleteBill } from "@/lib/actions/bills";
import { parseBRL } from "@/lib/money";
import { MoneyInput, toMoneyInput } from "./money-input";
import { cardLabel } from "@/lib/finance/card-label";
import { CategorySelect } from "./category-select";
import type { Bill, BillRepeat, BankWithBalance, CardWithInvoice, Category, TxType } from "@/types/finance";
import { useDraft } from "@/hooks/use-draft";
import { useDesktopAutofocus } from "@/hooks/use-desktop-autofocus";
import { errorText } from "@/lib/errors";

const LABEL = "text-sm font-medium text-white/85";

export type BillDraft = Partial<Omit<Bill, "id">>;

/** Nova conta a pagar ou receber, ou editar uma. `draft` preenche a partir de "Encontrados no histórico". */
export function BillFormSheet({
  bill,
  draft,
  defaultDate,
  categories,
  banks,
  cards,
  onClose,
}: {
  bill?: Bill;
  draft?: BillDraft;
  defaultDate: string;
  categories: Category[];
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  onClose: () => void;
}) {
  return (
    <GlassSheet title={bill ? "Editar conta" : "Nova conta"} onClose={onClose} footer={<Footer bill={bill} draftName={billDraftName(bill, draft)} />}>
      <Form bill={bill} draft={draft} defaultDate={defaultDate} categories={categories} banks={banks} cards={cards} />
    </GlassSheet>
  );
}

/** Rascunho no aparelho. As contas sugeridas pelo histórico já vêm preenchidas e não guardam. */
const billDraftName = (bill?: Bill, draft?: BillDraft) => (bill ? `conta:${bill.id}` : draft ? null : "conta:nova");

function Footer({ bill, draftName }: { bill?: Bill; draftName: string | null }) {
  const confirm = useConfirm();
  const close = useSheetClose();
  async function remove() {
    if (!bill) return;
    if (!(await confirm({ title: "Excluir conta", message: `Excluir "${bill.description}"? Os lançamentos já feitos continuam.`, confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      await deleteBill(bill.id);
      toast.success("Conta excluída.");
      close();
    } catch (e) {
      toast.error(errorText(e, "Erro ao excluir"));
    }
  }
  return (
    <SheetFooter
      danger={bill ? { label: "Excluir", icon: Trash2, onClick: remove } : undefined}
      secondary={{ label: "Cancelar", draft: draftName ?? undefined }}
      primary={{ label: "Salvar", icon: Check, type: "submit", form: "bill-form" }}
    />
  );
}

function Form({ bill, draft, defaultDate, categories, banks, cards }: { bill?: Bill; draft?: BillDraft; defaultDate: string; categories: Category[]; banks: BankWithBalance[]; cards: CardWithInvoice[] }) {
  const desktopFocus = useDesktopAutofocus();
  const close = useSheetClose();
  const src = bill ?? draft ?? {};
  const [type, setType] = useState<TxType>(src.type ?? "expense");
  const [description, setDescription] = useState(src.description ?? "");
  const [amount, setAmount] = useState(src.amount ? toMoneyInput(src.amount) : "");
  const [dueDate, setDueDate] = useState(src.due_date ?? defaultDate);
  const [repeat, setRepeat] = useState<BillRepeat>(src.repeat ?? "monthly");
  const [categoryId, setCategoryId] = useState<number | null>(src.category_id ?? null);
  const [payWith, setPayWith] = useState(src.card_id ? `c${src.card_id}` : src.bank_id ? `b${src.bank_id}` : "");
  const [active, setActive] = useState(src.active ?? true);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const saved = useDraft(
    billDraftName(bill, draft),
    bill ? JSON.stringify(bill) : "",
    { type, description, amount, dueDate, repeat, categoryId, payWith, active },
    (d) => {
      if (d.type) setType(d.type);
      if (d.description !== undefined) setDescription(d.description);
      if (d.amount !== undefined) setAmount(d.amount);
      if (d.dueDate) setDueDate(d.dueDate);
      if (d.repeat) setRepeat(d.repeat);
      if (d.categoryId !== undefined) setCategoryId(d.categoryId);
      if (d.payWith !== undefined) setPayWith(d.payWith);
      if (d.active !== undefined) setActive(d.active);
    }
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = parseBRL(amount);
    if (!description.trim() || !value || value <= 0) return toast.error("Preencha a descrição e um valor válido.");
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const input = {
        description: description.trim(), amount: value, type, category_id: categoryId,
        bank_id: payWith.startsWith("b") ? Number(payWith.slice(1)) : null,
        card_id: payWith.startsWith("c") ? Number(payWith.slice(1)) : null,
        repeat, due_date: dueDate, active,
      };
      if (bill) await updateBill(bill.id, input);
      else await createBill(input, saved.retryKey());
      saved.done();
      toast.success("Conta salva.");
      close();
    } catch (err) {
      toast.error(errorText(err, "Erro ao salvar"));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  const payOptions = [
    { value: "", label: "Não definido" },
    ...banks.map((b) => ({ value: `b${b.id}`, label: b.name, icon: b.icon })),
    ...(type === "expense" ? cards.map((c) => ({ value: `c${c.id}`, label: cardLabel(c.name) })) : []),
  ];

  return (
    <form id="bill-form" onSubmit={submit} className="space-y-4" aria-busy={saving}>
      <PillTabs<TxType>
        label="Tipo"
        value={type}
        onChange={(v) => { setType(v); setCategoryId(null); if (v === "income" && payWith.startsWith("c")) setPayWith(""); }}
        items={[{ value: "expense", label: "A pagar" }, { value: "income", label: "A receber" }]}
      />
      <label className="block space-y-1.5"><span className={LABEL}>Descrição</span><input className={GLASS_FIELD} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex.: aluguel" autoFocus={desktopFocus} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5"><span className={LABEL}>Valor</span><MoneyInput value={amount} onChange={setAmount} /></label>
        <div className="space-y-1.5"><span className={LABEL}>{repeat === "once" ? "Vencimento" : "Primeiro vencimento"}</span><DateField value={dueDate} onChange={setDueDate} aria-label="Vencimento" /></div>
      </div>
      <div className="space-y-1.5">
        <span className={LABEL}>Repete</span>
        <PillTabs<BillRepeat>
          label="Repetição"
          value={repeat}
          onChange={setRepeat}
          items={[{ value: "once", label: "Uma vez" }, { value: "monthly", label: "Todo mês" }, { value: "yearly", label: "Todo ano" }]}
        />
      </div>
      <div className="space-y-1.5"><span className={LABEL}>Categoria</span><CategorySelect value={categoryId} categories={categories} kind={type} onChange={setCategoryId} /></div>
      <div className="space-y-1.5"><span className={LABEL}>{type === "expense" ? "Paga com" : "Entra em"}</span><SelectMenu value={payWith} options={payOptions} onChange={setPayWith} /></div>
      {bill && repeat !== "once" && (
        <label className="flex items-center gap-2 text-sm text-white/85">
          <GlassCheckbox checked={!active} onChange={(c) => setActive(!c)} />
          Pausada (não aparece nos próximos meses)
        </label>
      )}
    </form>
  );
}
