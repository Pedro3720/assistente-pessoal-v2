"use client";

import { useState, useRef } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { parseBRL } from "@/lib/money";
import { createCard, updateCard } from "@/lib/actions/finance";
import { CARD_COLORS } from "@/lib/finance/defaults";
import { GlassSheet, SheetFooter, GLASS_FIELD, useSheetClose } from "@/components/immersive";
import { MoneyInput, toMoneyInput } from "./money-input";
import { SelectMenu, type SelectOption } from "@/components/ui/select-menu";
import { cn } from "@/lib/utils";
import type { BankWithBalance, CardWithInvoice } from "@/types/finance";
import { useDesktopAutofocus } from "@/hooks/use-desktop-autofocus";
import { errorText } from "@/lib/errors";

const LABEL = "text-sm font-medium text-white/85";

const NETWORK_OPTIONS: SelectOption[] = [
  { value: "visa", label: "Visa" },
  { value: "mastercard", label: "Mastercard" },
  { value: "elo", label: "Elo" },
  { value: "amex", label: "Amex" },
  { value: "hipercard", label: "Hipercard" },
];

const TIER_OPTIONS: SelectOption[] = [
  { value: "standard", label: "Padrão" },
  { value: "gold", label: "Gold" },
  { value: "platinum", label: "Platinum" },
  { value: "black", label: "Black" },
];

/**
 * Formulário de cartão (criar e editar), numa janela de vidro. Sem `card`,
 * cria um novo; com `card`, edita o existente.
 */
export function CardForm({
  banks,
  card,
  onClose,
}: {
  banks: BankWithBalance[];
  card?: CardWithInvoice;
  onClose: () => void;
}) {
  return (
    <GlassSheet
      title={card ? "Editar cartão" : "Novo cartão"}
      onClose={onClose}
      footer={<SheetFooter secondary={{ label: "Cancelar" }} primary={{ label: "Salvar", icon: Check, type: "submit", form: "card-form" }} />}
    >
      <Form banks={banks} card={card} />
    </GlassSheet>
  );
}

function Form({ banks, card }: { banks: BankWithBalance[]; card?: CardWithInvoice }) {
  const desktopFocus = useDesktopAutofocus();
  const close = useSheetClose();
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [name, setName] = useState(card?.name ?? "");
  const [bankId, setBankId] = useState<string>(card?.bank_id ? String(card.bank_id) : "");
  const [limit, setLimit] = useState(card?.credit_limit ? toMoneyInput(card.credit_limit) : "");
  const [opening, setOpening] = useState(card?.opening_invoice ? toMoneyInput(card.opening_invoice) : "");
  const [closing, setClosing] = useState(card?.closing_day ? String(card.closing_day) : "");
  const [due, setDue] = useState(card?.due_day ? String(card.due_day) : "");
  const [color, setColor] = useState(card?.color ?? CARD_COLORS[0]);
  const [network, setNetwork] = useState(card?.network ?? "");
  const [holder, setHolder] = useState(card?.holder ?? "");
  const [last4, setLast4] = useState(card?.last4 ?? "");
  const [tier, setTier] = useState(card?.tier ?? "");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast.error("Dê um nome ao cartão.");
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    const input = {
      name: name.trim(),
      bank_id: bankId ? Number(bankId) : null,
      credit_limit: parseBRL(limit) || 0,
      opening_invoice: parseBRL(opening) || 0,
      closing_day: closing ? Number(closing) : null,
      due_day: due ? Number(due) : null,
      color,
      network: network || null,
      holder: holder.trim() || null,
      last4: last4 || null,
      tier: tier || null,
    };
    try {
      if (card) await updateCard(card.id, input);
      else await createCard(input);
      toast.success("Cartão salvo.");
      close();
    } catch (err) {
      toast.error(errorText(err, "Erro ao salvar cartão"));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <form id="card-form" onSubmit={save} className="space-y-4" aria-busy={saving}>
      <label className="block space-y-1.5">
        <span className={LABEL}>Nome</span>
        <input value={name} onChange={(e) => setName(e.target.value)} autoFocus={desktopFocus} placeholder="Nome do cartão" className={GLASS_FIELD} />
      </label>
      <div className="space-y-1.5">
        <span className={LABEL}>Conta que paga a fatura</span>
        <SelectMenu
          value={bankId}
          options={[{ value: "", label: "Sem conta vinculada" }, ...banks.map((b) => ({ value: String(b.id), label: b.name, icon: b.icon }))]}
          onChange={setBankId}
          placeholder="Sem conta vinculada"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5"><span className={LABEL}>Limite</span><MoneyInput value={limit} onChange={setLimit} /></label>
        <label className="block space-y-1.5"><span className={LABEL}>Fatura atual</span><MoneyInput value={opening} onChange={setOpening} /></label>
        <label className="block space-y-1.5">
          <span className={LABEL}>Fecha (dia)</span>
          <input type="number" min={1} max={31} value={closing} onChange={(e) => setClosing(e.target.value)} className={GLASS_FIELD} />
        </label>
        <label className="block space-y-1.5">
          <span className={LABEL}>Vence (dia)</span>
          <input type="number" min={1} max={31} value={due} onChange={(e) => setDue(e.target.value)} className={GLASS_FIELD} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <span className={LABEL}>Bandeira</span>
          <SelectMenu value={network} options={NETWORK_OPTIONS} onChange={setNetwork} placeholder="Selecionar" className="w-full" />
        </div>
        <div className="space-y-1.5">
          <span className={LABEL}>Variante</span>
          <SelectMenu value={tier} options={TIER_OPTIONS} onChange={setTier} placeholder="Selecionar" className="w-full" />
        </div>
        <label className="block space-y-1.5">
          <span className={LABEL}>Titular</span>
          <input value={holder} onChange={(e) => setHolder(e.target.value)} placeholder="Nome impresso no cartão" className={GLASS_FIELD} />
        </label>
        <label className="block space-y-1.5">
          <span className={LABEL}>Quatro últimos dígitos</span>
          <input
            inputMode="numeric"
            maxLength={4}
            value={last4}
            onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="0000"
            className={GLASS_FIELD}
          />
        </label>
      </div>
      <div className="space-y-1.5">
        <span className={LABEL}>Cor</span>
        <div className="flex flex-wrap gap-2">
          {CARD_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={`Cor ${c}`}
              className={cn("h-7 w-7 rounded-full border-2 transition-all", color === c ? "scale-110 border-white" : "border-transparent")}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
    </form>
  );
}
