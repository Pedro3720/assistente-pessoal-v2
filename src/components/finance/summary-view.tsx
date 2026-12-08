import { Wallet, CreditCard, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { GlassCard, GlassEmpty } from "@/components/immersive";
import { EntityIcon } from "@/components/ui/entity-icon";
import { Reveal } from "@/components/effects/reveal";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { CategoryTotal } from "@/lib/finance/category-totals";

/** Aba Resumo (versão A aprovada): Sobra em destaque, o mês visto e gastos por categoria em barras. */
export function SummaryView({
  tenho,
  devo,
  faturaAtual,
  entrou,
  saiu,
  categories,
  monthLabel,
}: {
  tenho: number;
  devo: number;
  faturaAtual: number;
  entrou: number;
  saiu: number;
  categories: CategoryTotal[];
  monthLabel: string;
}) {
  const sobra = tenho - devo;
  const resultado = entrou - saiu;
  const maxBar = Math.max(entrou, saiu, 1);
  const maxCat = Math.max(...categories.map((c) => c.total), 1);

  return (
    <Reveal stagger className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <GlassCard body="padded">
          <p className="text-sm font-medium text-white/70">Sobra hoje</p>
          <p className={cn("mt-1 font-display text-4xl font-bold tracking-tight tabular-nums md:text-5xl", sobra < 0 ? "text-red-300" : "text-white")}>
            {formatBRL(sobra)}
          </p>
          <p className="mt-1 text-xs text-white/55">O que você tem nas contas menos o que deve nos cartões.</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/8 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-white/65"><Wallet className="h-3.5 w-3.5" /> Tenho</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-white">{formatBRL(tenho)}</p>
            </div>
            <div className="rounded-2xl bg-white/8 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-white/65"><CreditCard className="h-3.5 w-3.5" /> Devo</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-white">{formatBRL(devo)}</p>
              <p className="mt-0.5 text-[11px] text-white/55">fatura atual {formatBRL(faturaAtual)}</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard title={<span>{monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}</span>} body="padded">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <p className="flex items-center gap-1 text-xs text-white/65"><ArrowDownLeft className="h-3.5 w-3.5 text-emerald-300" /> Entrou</p>
              <p className="mt-1 font-semibold tabular-nums text-emerald-300">{formatBRL(entrou)}</p>
            </div>
            <div>
              <p className="flex items-center gap-1 text-xs text-white/65"><ArrowUpRight className="h-3.5 w-3.5 text-red-300" /> Saiu</p>
              <p className="mt-1 font-semibold tabular-nums text-white">{formatBRL(saiu)}</p>
            </div>
            <div>
              <p className="text-xs text-white/65">Resultado</p>
              <p className={cn("mt-1 font-semibold tabular-nums", resultado < 0 ? "text-red-300" : "text-white")}>{formatBRL(resultado)}</p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-emerald-400/85" style={{ width: `${(entrou / maxBar) * 100}%` }} />
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-red-400/85" style={{ width: `${(saiu / maxBar) * 100}%` }} />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-white/50">Pagamento de fatura e transferência não entram em Saiu: a compra já contou.</p>
        </GlassCard>
      </div>

      <GlassCard title="Gastos por categoria" body={categories.length ? "padded" : "none"}>
        {categories.length === 0 ? (
          <GlassEmpty lottie="/lottie/empty-finance.lottie" text="Nenhum gasto neste mês." />
        ) : (
          <ul className="space-y-3.5">
            {categories.map((c) => (
              <li key={c.key} className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white">
                  <EntityIcon value={c.icon} size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-medium text-white">{c.name}</p>
                    <p className="shrink-0 text-sm font-semibold tabular-nums text-white">{formatBRL(c.total)}</p>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full" style={{ width: `${(c.total / maxCat) * 100}%`, backgroundColor: c.color }} />
                    </div>
                    <span className="w-9 shrink-0 text-right text-[11px] tabular-nums text-white/55">{Math.round(c.share * 100)}%</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </GlassCard>
    </Reveal>
  );
}
