"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Check, Trash2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, GLASS_FIELD, useConfirm, useSheetClose } from "@/components/immersive";
import { DateField } from "@/components/ui/date-field";
import { GlassCheckbox } from "@/components/ui/glass-checkbox";
import {
  updateTransaction, deleteTransaction, deleteTransferGroup, deleteTransactionGroup, renameInstallmentGroup,
} from "@/lib/actions/finance";
import { reviewTransaction, markReviewed } from "@/lib/actions/review";
import { normalizeText } from "@/lib/finance/text";
import { suggestPattern } from "@/lib/finance/rules";
import { isCardCredit, categoryKindOf } from "@/lib/finance/card-credit";
import { cardLabel } from "@/lib/finance/card-label";
import { formatBRL, parseBRL } from "@/lib/money";
import { formatDateBR } from "@/lib/dates";
import { MoneyInput, toMoneyInput } from "./money-input";
import { CategorySelect } from "./category-select";
import type { BankWithBalance, CardWithInvoice, Category, Transaction } from "@/types/finance";

const LABEL = "text-sm font-medium text-white/85";
const SOURCE: Record<Transaction["source"], string> = { manual: "Lançado à mão", ofx: "Importado de extrato", pluggy: "Chegou pelo Open Finance" };

/** Janela de um lançamento: ver, editar, revisar (com regra) e excluir. */
export function TransactionSheet({
  tx,
  all,
  categories,
  banks,
  cards,
  onClose,
}: {
  tx: Transaction;
  /** lançamentos do mês, para achar a outra perna da transferência */
  all: Transaction[];
  categories: Category[];
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  onClose: () => void;
}) {
  const pending = tx.reviewed === false;
  const footerLabel = pending ? "Salvar e marcar revisado" : "Salvar";
  return (
    <GlassSheet
      title={tx.is_transfer ? "Transferência" : tx.is_card_payment ? "Pagamento de fatura" : isCardCredit(tx) ? "Estorno" : "Lançamento"}
      onClose={onClose}
      footer={<Footer tx={tx} label={footerLabel} />}
    >
      <Body tx={tx} all={all} categories={categories} banks={banks} cards={cards} />
    </GlassSheet>
  );
}

function Footer({ tx, label }: { tx: Transaction; label: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const close = useSheetClose();
  async function remove() {
    const group = tx.transfer_group ?? tx.purchase_group;
    const msg = tx.transfer_group
      ? "Excluir a transferência (os dois lançamentos)?"
      : tx.purchase_group
        ? "Excluir a compra parcelada inteira (todas as parcelas)?"
        : `Excluir "${tx.description}"?`;
    if (!(await confirm({ title: "Excluir lançamento", message: msg, confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      if (tx.transfer_group) await deleteTransferGroup(tx.transfer_group);
      else if (tx.purchase_group && group) await deleteTransactionGroup(group);
      else await deleteTransaction(tx.id);
      toast.success("Lançamento excluído.");
      router.refresh();
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }
  async function markDone() {
    try {
      await markReviewed([tx.id]);
      toast.success("Revisado.");
      router.refresh();
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao revisar");
    }
  }
  if (tx.is_transfer) {
    return (
      <SheetFooter
        danger={{ label: "Excluir", icon: Trash2, onClick: remove }}
        primary={tx.reviewed !== false ? { label: "Fechar", onClick: close } : { label: "Marcar revisado", icon: Check, onClick: markDone }}
      />
    );
  }
  return (
    <SheetFooter
      danger={{ label: "Excluir", icon: Trash2, onClick: remove }}
      secondary={{ label: "Cancelar" }}
      primary={{ label, icon: Check, type: "submit", form: "tx-edit" }}
    />
  );
}

function Body({ tx, all, categories, banks, cards }: { tx: Transaction; all: Transaction[]; categories: Category[]; banks: BankWithBalance[]; cards: CardWithInvoice[] }) {
  const router = useRouter();
  const close = useSheetClose();
  const [description, setDescription] = useState(tx.description);
  const [amount, setAmount] = useState(toMoneyInput(Number(tx.amount)));
  const [date, setDate] = useState(tx.occurred_on);
  const [categoryId, setCategoryId] = useState<number | null>(tx.category_id);
  const [ruleOn, setRuleOn] = useState(false);
  const [pattern, setPattern] = useState(suggestPattern(tx.description));
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState(tx.description.replace(/\s*\(\d+\/\d+\)\s*$/, ""));

  const bank = banks.find((b) => b.id === tx.bank_id);
  const card = cards.find((c) => c.id === tx.card_id);
  const pending = tx.reviewed === false;
  const canRule = pending && !tx.is_card_payment && categoryId !== null;

  if (tx.is_transfer) {
    const other = all.find((t) => t.transfer_group === tx.transfer_group && t.id !== tx.id);
    // a ponta pode ser um cartão (Pix no crédito)
    const nameOf = (x: Transaction | undefined) =>
      x?.card_id ? cardLabel(cards.find((c) => c.id === x.card_id)?.name ?? "") : banks.find((b) => b.id === x?.bank_id)?.name ?? "?";
    const from = nameOf(tx.type === "expense" ? tx : other);
    const to = nameOf(tx.type === "expense" ? other : tx);
    return (
      <div className="space-y-2 text-sm text-white/75">
        <p className="font-display text-3xl font-bold tabular-nums text-white">{formatBRL(Number(tx.amount))}</p>
        <p>{tx.description}</p>
        <p>De <b className="text-white">{from}</b> para <b className="text-white">{to}</b>, em {formatDateBR(tx.occurred_on)}.</p>
        <p className="text-xs text-white/55">Para mudar uma transferência, exclua e lance de novo.</p>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = parseBRL(amount);
    if (!description.trim() || !value || value <= 0) return toast.error("Preencha a descrição e um valor válido.");
    if (pending && canRule && ruleOn && normalizeText(pattern).length < 2) return toast.error("Texto da regra muito curto.");
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await updateTransaction(tx.id, {
        description: description.trim(), amount: value, type: tx.type, category_id: categoryId,
        bank_id: tx.bank_id, card_id: tx.card_id, is_card_payment: tx.is_card_payment, occurred_on: date,
      });
      if (pending) {
        const { applied } = await reviewTransaction(tx.id, categoryId, canRule && ruleOn ? pattern : null);
        toast.success(applied > 0 ? `Revisado. A regra também categorizou ${applied} outro(s).` : "Revisado.");
      } else toast.success("Lançamento salvo.");
      router.refresh();
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  async function rename() {
    if (!tx.purchase_group) return;
    if (!newName.trim()) return toast.error("Digite o novo nome.");
    try {
      await renameInstallmentGroup(tx.purchase_group, newName.trim());
      router.refresh();
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao renomear");
    }
  }

  return (
    <form id="tx-edit" onSubmit={submit} className="space-y-4" aria-busy={saving}>
      <p className="text-xs text-white/60">
        {SOURCE[tx.source]}
        {bank ? ` · ${bank.name}` : card ? ` · ${card.name}` : ""}
        {tx.installments > 1 ? ` · parcela ${tx.installment_no}/${tx.installments}` : ""}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5"><span className={LABEL}>Valor</span><MoneyInput value={amount} onChange={setAmount} /></label>
        <div className="space-y-1.5"><span className={LABEL}>Data</span><DateField value={date} onChange={setDate} aria-label="Data" /></div>
      </div>
      <label className="block space-y-1.5"><span className={LABEL}>Descrição</span><input className={GLASS_FIELD} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      {!tx.is_card_payment && (
        <div className="space-y-1.5">
          <span className={LABEL}>Categoria</span>
          <CategorySelect value={categoryId} categories={categories} kind={categoryKindOf(tx)} onChange={setCategoryId} />
        </div>
      )}
      {canRule && (
        <div className="space-y-2 rounded-2xl bg-white/8 p-3">
          <label className="flex items-center gap-2 text-sm text-white/85">
            <GlassCheckbox checked={ruleOn} onChange={setRuleOn} />
            Sempre usar esta categoria quando a descrição tiver:
          </label>
          <input className={GLASS_FIELD} value={pattern} onChange={(e) => setPattern(e.target.value)} disabled={!ruleOn} aria-label="Texto da regra" />
        </div>
      )}
      {tx.purchase_group && (
        <div className="space-y-2">
          <button type="button" onClick={() => setRenaming((v) => !v)} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-white/75 hover:bg-white/10 hover:text-white">
            <Pencil className="h-3.5 w-3.5" /> Renomear a compra parcelada
          </button>
          {renaming && (
            <div className="flex flex-wrap items-center gap-2">
              <input className={`${GLASS_FIELD} min-w-0 flex-1`} value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Novo nome da compra" />
              <button type="button" onClick={rename} className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25">Salvar nome</button>
              <button type="button" onClick={() => setRenaming(false)} className="rounded-full px-3 py-1.5 text-xs font-medium text-white/75 hover:bg-white/10">Cancelar</button>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
