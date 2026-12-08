"use client";

import { useRouter } from "next/navigation";
import { Pencil, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, HERO_SOLID, useConfirm, useSheetClose } from "@/components/immersive";
import { deleteCard } from "@/lib/actions/finance";
import { formatBRL } from "@/lib/money";
import { formatDateBR } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { cardLabel } from "@/lib/finance/card-label";
import type { InvoiceEstado } from "@/lib/finance/invoice-status";
import type { CardWithInvoice } from "@/types/finance";

const ESTADO: Record<InvoiceEstado, { label: string; cls: string }> = {
  aberta: { label: "Aberta", cls: "bg-sky-400/15 text-sky-200" },
  fechada: { label: "Fechada", cls: "bg-amber-400/15 text-amber-200" },
  paga: { label: "Paga", cls: "bg-emerald-400/15 text-emerald-200" },
  vazia: { label: "Sem gastos", cls: "bg-white/10 text-white/70" },
};

/** Janela grande do cartão: fatura, compras, parcelas, próximas faturas e ações. */
export function CardSheet({
  card,
  estado,
  pago,
  onClose,
  onPay,
  onEdit,
  children,
}: {
  card: CardWithInvoice;
  estado: InvoiceEstado;
  pago: number;
  onClose: () => void;
  onPay: () => void;
  onEdit: () => void;
  /** CardInvoiceRows, CardInstallments e CardForecast, montados por quem abre */
  children: React.ReactNode;
}) {
  return (
    <GlassSheet title={cardLabel(card.name)} size="lg" onClose={onClose} footer={<Footer card={card} onEdit={onEdit} />}>
      <div className="space-y-6">
        <div className="rounded-2xl bg-white/8 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-white/60">Fatura atual</p>
              <p className="font-display text-3xl font-bold tabular-nums text-white">{formatBRL(card.fatura_mes)}</p>
              <p className="mt-1 text-xs text-white/60">
                {card.cycle_end ? `Fecha ${formatDateBR(card.cycle_end)}` : "Sem dia de fechamento"}
                {card.cycle_due ? ` · vence ${formatDateBR(card.cycle_due)}` : ""}
                {pago > 0 && estado !== "paga" ? ` · pago ${formatBRL(pago)}` : ""}
              </p>
            </div>
            <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", ESTADO[estado].cls)}>{ESTADO[estado].label}</span>
          </div>
          <div className="mt-4">
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-white/80" style={{ width: `${card.credit_limit > 0 ? Math.min(100, (card.utilizado_total / card.credit_limit) * 100) : 0}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-white/60">Disponível {formatBRL(card.disponivel)} de {formatBRL(card.credit_limit)}</p>
          </div>
          {estado !== "paga" && estado !== "vazia" && (
            <button type="button" onClick={onPay} className={cn(HERO_SOLID, "mt-4")}><Wallet className="h-4 w-4" /> Pagar fatura</button>
          )}
        </div>
        {children}
      </div>
    </GlassSheet>
  );
}

function Footer({ card, onEdit }: { card: CardWithInvoice; onEdit: () => void }) {
  const router = useRouter();
  const confirm = useConfirm();
  const close = useSheetClose();
  async function remove() {
    if (!(await confirm({ title: "Excluir cartão", message: `Excluir o cartão "${card.name}"? Essa ação não pode ser desfeita.`, confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      await deleteCard(card.id);
      toast.success("Cartão excluído.");
      router.refresh();
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }
  return <SheetFooter danger={{ label: "Excluir", icon: Trash2, onClick: remove }} primary={{ label: "Editar cartão", icon: Pencil, onClick: onEdit }} />;
}
