"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, useSheetClose } from "@/components/immersive";
import { findBillCandidates, payBill, type PayMode } from "@/lib/actions/bills";
import { formatBRL } from "@/lib/money";
import { formatDateBR } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { BillOccurrence, Transaction } from "@/types/finance";

type Choice = { kind: "link"; id: number } | { kind: "create" } | { kind: "none" };

/** "Paguei" / "Recebi": liga a um lançamento, lança agora ou só marca. */
export function PayBillSheet({ occ, onClose }: { occ: BillOccurrence; onClose: () => void }) {
  const verbo = occ.type === "income" ? "Recebi" : "Paguei";
  const [cands, setCands] = useState<Transaction[] | null>(null);
  return (
    <GlassSheet title={`${verbo}: ${occ.description}`} onClose={onClose} footer={<SheetFooter secondary={{ label: "Cancelar" }} primary={{ label: "Confirmar", icon: Check, type: "submit", form: "pay-bill", disabled: cands === null }} />}>
      <Body occ={occ} cands={cands} setCands={setCands} />
    </GlassSheet>
  );
}

function Body({
  occ,
  cands,
  setCands,
}: {
  occ: BillOccurrence;
  cands: Transaction[] | null;
  setCands: (c: Transaction[]) => void;
}) {
  const router = useRouter();
  const close = useSheetClose();
  const [choice, setChoice] = useState<Choice>({ kind: "create" });
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    if (occ.bill_id === null) return;
    findBillCandidates(occ.bill_id, occ.date)
      .then((list) => {
        setCands(list);
        if (list.length > 0) setChoice({ kind: "link", id: list[0].id });
      })
      .catch(() => setCands([]));
  }, [occ.bill_id, occ.date]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (occ.bill_id === null) return;
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const mode: PayMode = choice.kind === "link" ? { kind: "link", transactionId: choice.id } : choice;
      await payBill(occ.bill_id, occ.date, mode);
      toast.success(occ.type === "income" ? "Marcado como recebido." : "Marcado como pago.");
      router.refresh();
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  const option = (key: string, selected: boolean, onPick: () => void, title: string, meta: string) => (
    <button key={key} type="button" onClick={onPick} className={cn("flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors", selected ? "bg-white/18 ring-1 ring-white/40" : "hover:bg-white/10")}>
      <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-full border", selected ? "border-white bg-white text-[#0B1220]" : "border-white/40")}>{selected && <Check className="h-3 w-3" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-white">{title}</span>
        <span className="block text-xs text-white/60">{meta}</span>
      </span>
    </button>
  );

  return (
    <form id="pay-bill" onSubmit={submit} className="space-y-3" aria-busy={saving}>
      <p className="text-sm text-white/70">{formatBRL(occ.amount)} · vence {formatDateBR(occ.date)}</p>
      {cands === null ? (
        <p className="flex items-center gap-2 text-sm text-white/60"><Loader2 className="h-4 w-4 animate-spin" /> Procurando o lançamento</p>
      ) : (
        cands.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/55">Lançamentos parecidos</p>
            {cands.map((t) => option(`t${t.id}`, choice.kind === "link" && choice.id === t.id, () => setChoice({ kind: "link", id: t.id }), t.description, `${formatDateBR(t.occurred_on)} · ${formatBRL(Number(t.amount))}`))}
          </div>
        )
      )}
      <div className="space-y-1">
        {option("create", choice.kind === "create", () => setChoice({ kind: "create" }), "Lançar agora", `Cria o lançamento de ${formatBRL(occ.amount)} em ${formatDateBR(occ.date)}`)}
        {option("none", choice.kind === "none", () => setChoice({ kind: "none" }), "Só marcar", "Sem criar lançamento")}
      </div>
    </form>
  );
}
