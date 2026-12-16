"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Trash2, RefreshCw, Upload, List } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, GLASS_FIELD, HERO_GLASS, useConfirm, useSheetClose } from "@/components/immersive";
import { IconPicker } from "@/components/ui/icon-picker";
import { EntityIcon } from "@/components/ui/entity-icon";
import { createBank, updateBank, deleteBank } from "@/lib/actions/finance";
import { syncPluggyItem } from "@/lib/actions/pluggy";
import { formatBRL, parseBRL } from "@/lib/money";
import { formatDateBR } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { MoneyInput, toMoneyInput } from "./money-input";
import type { BankWithBalance } from "@/types/finance";
import { useDesktopAutofocus } from "@/hooks/use-desktop-autofocus";

const LABEL = "text-sm font-medium text-white/85";

/** Janela da conta: saldo, origem e ações. */
export function AccountSheet({
  bank,
  onClose,
  onEdit,
  onImport,
  onStatement,
}: {
  bank: BankWithBalance;
  onClose: () => void;
  onEdit: () => void;
  onImport: () => void;
  onStatement: () => void;
}) {
  return (
    <GlassSheet title={bank.name} onClose={onClose} footer={<AccountFooter bank={bank} onEdit={onEdit} />}>
      <AccountBody bank={bank} onImport={onImport} onStatement={onStatement} />
    </GlassSheet>
  );
}

function AccountFooter({ bank, onEdit }: { bank: BankWithBalance; onEdit: () => void }) {
  const router = useRouter();
  const confirm = useConfirm();
  const close = useSheetClose();
  async function remove() {
    if (!(await confirm({ title: "Excluir conta", message: `Excluir "${bank.name}"? Os lançamentos dela ficam sem conta.`, confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      await deleteBank(bank.id);
      toast.success("Conta excluída.");
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }
  return <SheetFooter danger={{ label: "Excluir", icon: Trash2, onClick: remove }} primary={{ label: "Editar", icon: Pencil, onClick: onEdit }} />;
}

function AccountBody({ bank, onImport, onStatement }: { bank: BankWithBalance; onImport: () => void; onStatement: () => void }) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  async function sync() {
    if (!bank.pluggy_item_id) return;
    setSyncing(true);
    try {
      await syncPluggyItem(bank.pluggy_item_id);
      toast.success("Conta sincronizada.");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao sincronizar");
    } finally {
      setSyncing(false);
    }
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center overflow-hidden rounded-full bg-white/10"><EntityIcon value={bank.icon} fallback="bank" size={22} /></span>
        <div>
          <p className="font-display text-3xl font-bold tabular-nums text-white">{formatBRL(bank.balance)}</p>
          <p className="text-xs text-white/60">
            {bank.is_auto ? `Automática (Open Finance)${bank.last_synced_at ? `, sincronizada em ${formatDateBR(bank.last_synced_at.slice(0, 10))}` : ""}` : "Manual"}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onStatement} className={HERO_GLASS}><List className="h-4 w-4" /> Ver lançamentos</button>
        {bank.pluggy_item_id ? (
          <button type="button" onClick={sync} disabled={syncing} className={cn(HERO_GLASS, "disabled:opacity-50")}><RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} /> {syncing ? "Sincronizando" : "Sincronizar"}</button>
        ) : (
          <button type="button" onClick={onImport} className={HERO_GLASS}><Upload className="h-4 w-4" /> Importar extrato</button>
        )}
      </div>
    </div>
  );
}

/** Nova conta ou editar conta (nome, ícone ou logo do banco, saldo inicial). */
export function BankFormSheet({ bank, onClose }: { bank?: BankWithBalance; onClose: () => void }) {
  return (
    <GlassSheet title={bank ? "Editar conta" : "Nova conta"} onClose={onClose} footer={<SheetFooter secondary={{ label: "Cancelar" }} primary={{ label: "Salvar", icon: Check, type: "submit", form: "bank-form" }} />}>
      <BankForm bank={bank} />
    </GlassSheet>
  );
}

function BankForm({ bank }: { bank?: BankWithBalance }) {
  const desktopFocus = useDesktopAutofocus();
  const router = useRouter();
  const close = useSheetClose();
  const [name, setName] = useState(bank?.name ?? "");
  const [icon, setIcon] = useState(bank?.icon ?? "");
  const [opening, setOpening] = useState(bank ? toMoneyInput(bank.opening_balance) : "");
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast.error("Dê um nome à conta.");
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const input = { name: name.trim(), icon: icon || "landmark", opening_balance: parseBRL(opening) || 0 };
      if (bank) await updateBank(bank.id, input);
      else await createBank(input);
      toast.success("Conta salva.");
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return (
    <form id="bank-form" onSubmit={submit} className="space-y-4" aria-busy={saving}>
      <label className="block space-y-1.5"><span className={LABEL}>Nome</span><input className={GLASS_FIELD} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Inter" autoFocus={desktopFocus} /></label>
      <div className="space-y-1.5"><span className={LABEL}>Ícone ou banco</span><IconPicker value={icon} onChange={setIcon} withBanks fallback="bank" /></div>
      <label className="block space-y-1.5"><span className={LABEL}>Saldo inicial</span><MoneyInput value={opening} onChange={setOpening} /></label>
    </form>
  );
}
