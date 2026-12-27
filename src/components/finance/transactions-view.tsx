"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeftRight, CreditCard, Check, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { GlassCard, GlassEmpty, ListRow, PillTabs, SearchField } from "@/components/immersive";
import { SelectMenu } from "@/components/ui/select-menu";
import { EntityIcon } from "@/components/ui/entity-icon";
import { markReviewed } from "@/lib/actions/review";
import { formatBRL } from "@/lib/money";
import { formatDateBR } from "@/lib/dates";
import { normalizeText } from "@/lib/finance/text";
import { cn } from "@/lib/utils";
import { financeHref } from "./finance-tabs";
import { TransactionSheet } from "./transaction-sheet";
import { cardLabel } from "@/lib/finance/card-label";
import { isCardCredit } from "@/lib/finance/card-credit";
import type { BankStatement } from "@/lib/data/finance";
import type { BankWithBalance, CardWithInvoice, Category, Transaction } from "@/types/finance";
import { errorText } from "@/lib/errors";

type Pill = "all" | "review";

/** Aba Lançamentos: lista única por dia, com filtros de conta/cartão e categoria, e a revisão. */
export function TransactionsView({
  transactions,
  pending,
  categories,
  banks,
  cards,
  statement,
  conta,
  offset,
}: {
  transactions: Transaction[];
  pending: Transaction[];
  categories: Category[];
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  /** extrato da conta filtrada (b<id>), para o saldo do fim do dia */
  statement: BankStatement | null;
  /** "b<id>" (conta) ou "c<id>" (cartão) */
  conta: string | null;
  offset: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pill, setPill] = useState<Pill>(
    searchParams.get("filtro") === "revisar" || (pending.length > 0 && transactions.length === 0) ? "review" : "all"
  );
  // "Ver para revisar" leva a esta mesma página: o filtro da URL precisa valer sem remontar
  const filtro = searchParams.get("filtro");
  useEffect(() => {
    if (filtro === "revisar") setPill("review");
  }, [filtro]);
  // Saindo de "Para revisar", o ?filtro=revisar sai da URL: assim o próximo "Ver para revisar" muda a
  // URL de novo e o efeito acima volta a valer.
  const choosePill = (p: Pill) => {
    setPill(p);
    if (p !== "review" && filtro === "revisar") {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("filtro");
      const qs = params.toString();
      router.replace(qs ? `?${qs}` : "?", { scroll: false });
    }
  };
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search); // digitar vem antes de filtrar
  // "?cat=" vem do Resumo (clique numa categoria): o filtro começa nela e acompanha a URL
  const catParam = searchParams.get("cat");
  const [cat, setCat] = useState(catParam ?? "");
  useEffect(() => {
    if (catParam !== null) setCat(catParam);
  }, [catParam]);
  const [open, setOpen] = useState<Transaction | null>(null);

  const allTx = useMemo(() => {
    const m = new Map<number, Transaction>();
    for (const t of [...transactions, ...pending]) m.set(t.id, t);
    return [...m.values()];
  }, [transactions, pending]);
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const bankId = conta?.startsWith("b") ? Number(conta.slice(1)) : null;
  const cardId = conta?.startsWith("c") ? Number(conta.slice(1)) : null;

  const shown = useMemo(() => {
    const q = normalizeText(query);
    return (pill === "review" ? pending : transactions).filter((t) => {
      if (bankId !== null && t.bank_id !== bankId) return false;
      if (cardId !== null && t.card_id !== cardId) return false;
      // transferência aparece uma vez (a perna de saída), salvo com uma conta filtrada
      if (t.is_transfer && bankId === null && t.type !== "expense") return false;
      if (cat === "none" && t.category_id !== null) return false;
      if (cat && cat !== "none" && String(t.category_id) !== cat) return false;
      if (q && !normalizeText(t.description).includes(q)) return false;
      return true;
    });
  }, [pill, pending, transactions, bankId, cardId, cat, query]);

  const days = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const t of shown) map.set(t.occurred_on, [...(map.get(t.occurred_on) ?? []), t]);
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [shown]);

  const endBalance = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of statement?.days ?? []) if (d.entries[0]) m.set(d.date, d.entries[0].balance);
    return m;
  }, [statement]);

  const contaOptions = [
    { value: "", label: "Todas as contas e cartões" },
    ...banks.map((b) => ({ value: `b${b.id}`, label: b.name, icon: b.icon })),
    ...cards.map((c) => ({ value: `c${c.id}`, label: cardLabel(c.name) })),
  ];
  const catOptions = [
    { value: "", label: "Todas as categorias" },
    { value: "none", label: "Sem categoria" },
    ...categories.map((c) => ({ value: String(c.id), label: c.name, icon: c.icon })),
  ];

  async function review(ids: number[]) {
    try {
      await markReviewed(ids);
      toast.success(ids.length > 1 ? `${ids.length} lançamentos revisados.` : "Revisado.");
    } catch (e) {
      toast.error(errorText(e, "Erro ao revisar"));
    }
  }

  function origin(t: Transaction): string {
    if (t.is_transfer) {
      const other = allTx.find((x) => x.transfer_group === t.transfer_group && x.id !== t.id);
      // a ponta pode ser um cartão (Pix no crédito)
      const name = (x: Transaction | undefined) =>
        x?.card_id ? cardLabel(cards.find((c) => c.id === x.card_id)?.name ?? "") : banks.find((b) => b.id === x?.bank_id)?.name ?? "?";
      return t.type === "expense" ? `De ${name(t)} para ${name(other)}` : `De ${name(other)} para ${name(t)}`;
    }
    const where = t.card_id ? cardLabel(cards.find((c) => c.id === t.card_id)?.name ?? "") : banks.find((b) => b.id === t.bank_id)?.name ?? "";
    return t.installments > 1 ? `${where} · parcela ${t.installment_no}/${t.installments}` : where;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <PillTabs<Pill>
          label="Filtro de revisão"
          value={pill}
          onChange={choosePill}
          items={[
            { value: "all", label: "Todos" },
            { value: "review", label: "Para revisar", count: pending.length },
          ]}
        />
        <SearchField value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar lançamento" className="md:max-w-xs md:flex-1" />
        <div className="grid grid-cols-2 gap-2 md:flex md:flex-1 md:justify-end">
          <SelectMenu value={conta ?? ""} options={contaOptions} onChange={(v) => router.push(financeHref("lancamentos", offset, v ? { conta: v } : {}))} className="md:w-52" />
          <SelectMenu value={cat} options={catOptions} onChange={setCat} className="md:w-48" />
        </div>
      </div>

      {pill === "review" && pending.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-sky-400/10 px-4 py-2.5 text-sm text-sky-100">
          <span>Toque num lançamento para confirmar a categoria e criar uma regra.</span>
          <button type="button" onClick={() => review(pending.map((t) => t.id))} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25">
            <CheckCheck className="h-3.5 w-3.5" /> Marcar tudo como revisado
          </button>
        </div>
      )}

      {days.length === 0 ? (
        <GlassCard body="none">
          <GlassEmpty text={pill === "review" ? "Nada para revisar." : "Nenhum lançamento encontrado."} />
        </GlassCard>
      ) : (
        days.map(([date, list]) => {
          const dayTotal = list
            .filter((t) => !t.is_transfer && !t.is_card_payment)
            .reduce((s, t) => s + (t.type === "income" ? 1 : -1) * Number(t.amount), 0);
          const bal = endBalance.get(date);
          return (
            <GlassCard
              key={date}
              title={<span className="text-sm">{formatDateBR(date)}</span>}
              headerRight={
                <span className="text-xs tabular-nums text-white/60">
                  {formatBRL(dayTotal)}
                  {bal !== undefined && pill === "all" ? ` · saldo ${formatBRL(bal)}` : ""}
                </span>
              }
              body="list"
            >
              {list.map((t) => {
                const c = t.category_id ? catById.get(t.category_id) : undefined;
                const isPending = t.reviewed === false;
                return (
                  <ListRow
                    key={t.id}
                    onClick={() => setOpen(t)}
                    leading={
                      <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white">
                        {t.is_transfer ? <ArrowLeftRight className="h-4 w-4" /> : t.is_card_payment ? <CreditCard className="h-4 w-4" /> : <EntityIcon value={c?.icon ?? "tag"} size={16} />}
                        {isPending && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-sky-400 ring-2 ring-black/30" aria-label="Para revisar" />}
                      </span>
                    }
                    title={t.description}
                    meta={
                      <>
                        {t.is_transfer ? "Transferência" : t.is_card_payment ? "Pagamento de fatura" : `${isCardCredit(t) ? "Estorno · " : ""}${isPending && c ? `regra: ${c.name}` : c?.name ?? "Sem categoria"}`}
                        {" · "}
                        {origin(t)}
                      </>
                    }
                    trailing={
                      <div className="flex items-center gap-2">
                        {isPending && (
                          <button type="button" onClick={(e) => { e.stopPropagation(); review([t.id]); }} className="hidden items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/25 sm:inline-flex">
                            <Check className="h-3.5 w-3.5" /> Revisado
                          </button>
                        )}
                        <span className={cn("text-sm font-semibold tabular-nums", t.type === "income" && !t.is_transfer ? "text-emerald-300" : "text-white")}>
                          {t.type === "income" ? "+" : "-"}{formatBRL(Number(t.amount))}
                        </span>
                      </div>
                    }
                  />
                );
              })}
            </GlassCard>
          );
        })
      )}

      {open && <TransactionSheet tx={open} all={allTx} categories={categories} banks={banks} cards={cards} onClose={() => setOpen(null)} />}
    </div>
  );
}
