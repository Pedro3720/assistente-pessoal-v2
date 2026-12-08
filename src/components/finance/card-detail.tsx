import { Meter } from "@/components/ui/meter";
import { Money } from "@/components/ui/money";
import { formatBRL } from "@/lib/money";
import { monthLabel } from "@/lib/dates";
import { invoiceStatus, type InvoiceEstado } from "@/lib/finance/invoice-status";
import { bestPurchaseDay } from "@/lib/finance/billing-cycle";
import { cn } from "@/lib/utils";
import { CardDetailActions } from "./card-detail-actions";
import type { BankWithBalance, CardWithInvoice, Transaction } from "@/types/finance";

const SELO: Record<InvoiceEstado, string> = {
  aberta: "bg-positive/15 text-positive",
  paga: "bg-muted text-muted-foreground",
  fechada: "bg-negative/15 text-negative",
  vazia: "bg-muted text-muted-foreground",
};

const ROTULO: Record<InvoiceEstado, string> = {
  aberta: "Aberta",
  paga: "Paga",
  fechada: "Fechada",
  vazia: "Sem fatura",
};

/** "DD/MM" a partir de um "YYYY-MM-DD". O ano fica de fora: a fatura em foco
 *  já deixa o ano implícito pelo mês selecionado na página. */
function ddmm(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

/**
 * Cabeçalho do detalhe do cartão aberto na carteira: valor da fatura,
 * janela do ciclo, estado, limite e as três datas de referência. `children`
 * recebe os blocos seguintes (movimentações, parcelamentos, projeção). O
 * rodapé de gerenciar (editar/excluir, Task 12) vem depois de `children`.
 */
export function CardDetail({
  card,
  year,
  month,
  payments,
  banks,
  children,
}: {
  card: CardWithInvoice;
  /** ano e mês visualizados na página: definem a fatura em foco e o vencimento. */
  year: number;
  month: number;
  /** transações de pagamento (is_card_payment) deste cartão, já filtradas. */
  payments: Transaction[];
  /** contas para o seletor "conta vinculada" do formulário de editar. */
  banks: BankWithBalance[];
  children?: React.ReactNode;
}) {
  const { estado, pago, vencimento } = invoiceStatus(card, payments);
  const falta = card.fatura_mes - pago;
  const pctLimite = card.credit_limit > 0 ? (card.utilizado_total / card.credit_limit) * 100 : 0;

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-border p-4">
      <div>
        <p className="text-xs text-muted-foreground">Fatura de {monthLabel(year, month)}</p>
        <Money value={card.fatura_mes} className="text-2xl font-bold leading-tight" />
      </div>

      <p className="text-xs text-muted-foreground">
        Fecha {card.cycle_end ? ddmm(card.cycle_end) : "-"}, vence{" "}
        {vencimento ? ddmm(vencimento) : "-"}
      </p>

      <div>
        <span
          className={cn(
            "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium",
            SELO[estado]
          )}
        >
          {ROTULO[estado]}
        </span>
        {estado === "fechada" && pago > 0 && falta > 0 ? (
          <p className="mt-1.5 text-xs text-muted-foreground">
            Falta pagar <Money value={falta} className="font-medium" />
          </p>
        ) : null}
      </div>

      {card.credit_limit > 0 ? (
        <Meter
          value={card.utilizado_total}
          max={card.credit_limit}
          leftLabel={`${pctLimite.toFixed(0)}% do limite`}
          rightLabel={`${formatBRL(card.disponivel)} disponível`}
        />
      ) : null}

      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="text-[11px] text-muted-foreground">Melhor dia de compra</p>
          <p className="num mt-0.5 text-sm font-semibold">
            {card.closing_day ? bestPurchaseDay(card.closing_day) : "-"}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Fechamento</p>
          <p className="num mt-0.5 text-sm font-semibold">{card.closing_day ?? "-"}</p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Vencimento</p>
          <p className="num mt-0.5 text-sm font-semibold">{card.due_day ?? "-"}</p>
        </div>
      </div>

      {children}

      <CardDetailActions card={card} banks={banks} />
    </div>
  );
}
