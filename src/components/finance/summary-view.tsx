import { Wallet, CreditCard, ArrowDownLeft, ArrowUpRight, ChevronRight } from "lucide-react";
import { Link } from "next-view-transitions";
import { GlassCard, GlassEmpty } from "@/components/immersive";
import { EntityIcon } from "@/components/ui/entity-icon";
import { Reveal } from "@/components/effects/reveal";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { CategoryTotal } from "@/lib/finance/category-totals";
import { paceComparison } from "@/lib/finance/spend-pace";
import { SpendPaceChart } from "./spend-pace-chart";

/**
 * Aba Resumo: Sobra em destaque, o ritmo do mês (gasto acumulado contra o mês anterior, Onda 29) e os gastos por
 * categoria em barra empilhada e lista que leva aos lançamentos da categoria.
 */
export function SummaryView({
  tenho,
  devo,
  faturaAtual,
  entrou,
  saiu,
  categories,
  monthLabel,
  pace,
  prevPace,
  totalDays,
  isCurrentMonth,
  offset,
}: {
  tenho: number;
  devo: number;
  faturaAtual: number;
  entrou: number;
  saiu: number;
  categories: CategoryTotal[];
  monthLabel: string;
  pace: number[];
  prevPace: number[] | null;
  totalDays: number;
  isCurrentMonth: boolean;
  offset: number;
}) {
  const sobra = tenho - devo;
  const resultado = entrou - saiu;
  const totalCat = categories.reduce((s, c) => s + c.total, 0);
  const semMovimento = entrou <= 0 && pace.every((v) => v === 0);
  const cmp = semMovimento ? null : paceComparison(pace, prevPace, isCurrentMonth);
  const catHref = (key: string) => {
    const p = new URLSearchParams({ aba: "lancamentos", cat: key });
    if (offset) p.set("m", String(offset));
    return `/financas?${p.toString()}`;
  };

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
              <p className="mt-1 whitespace-nowrap text-[15px] font-semibold tabular-nums sm:text-lg text-white">{formatBRL(tenho)}</p>
            </div>
            <div className="rounded-2xl bg-white/8 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-white/65"><CreditCard className="h-3.5 w-3.5" /> Devo</p>
              <p className="mt-1 whitespace-nowrap text-[15px] font-semibold tabular-nums sm:text-lg text-white">{formatBRL(devo)}</p>
              <p className="mt-0.5 text-[11px] text-white/55">fatura atual {formatBRL(faturaAtual)}</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard title={<span>{monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}</span>} body="padded">
          <div className="flex justify-between gap-2 sm:grid sm:grid-cols-3 sm:gap-3">
            <div>
              <p className="flex items-center gap-1 text-xs text-white/65"><ArrowDownLeft className="h-3.5 w-3.5 text-emerald-300" /> Entrou</p>
              <p className="mt-1 whitespace-nowrap text-[15px] font-semibold tabular-nums sm:text-lg text-emerald-300">{formatBRL(entrou)}</p>
            </div>
            <div>
              <p className="flex items-center gap-1 text-xs text-white/65"><ArrowUpRight className="h-3.5 w-3.5 text-red-300" /> Saiu</p>
              <p className="mt-1 whitespace-nowrap text-[15px] font-semibold tabular-nums sm:text-lg text-white">{formatBRL(saiu)}</p>
            </div>
            <div>
              <p className="text-xs text-white/65">Resultado</p>
              <p className={cn("mt-1 whitespace-nowrap text-[15px] font-semibold tabular-nums sm:text-lg", resultado < 0 ? "text-red-300" : "text-white")}>{formatBRL(resultado)}</p>
            </div>
          </div>
          {semMovimento ? (
            <p className="mt-4 rounded-2xl bg-white/8 p-4 text-center text-sm text-white/60">Nenhum gasto neste mês ainda.</p>
          ) : (
            <SpendPaceChart pace={pace} prevPace={prevPace} totalDays={totalDays} entrou={entrou} />
          )}
          {cmp && (
            <p className="mt-3 text-xs text-white/70">
              {cmp.same ? (
                "Você está no mesmo ritmo do mês passado."
              ) : (
                <>
                  {cmp.sameDay ? "Até hoje você gastou " : "Você gastou "}
                  <b className="font-semibold tabular-nums text-white">
                    {formatBRL(Math.abs(cmp.diff))} a {cmp.diff > 0 ? "mais" : "menos"}
                  </b>
                  {cmp.sameDay ? " que no mesmo dia do mês passado." : " que no mês anterior."}
                </>
              )}
            </p>
          )}
          <p className="mt-3 text-[11px] text-white/50">Pagamento de fatura e transferência não entram em Saiu: a compra já contou.</p>
        </GlassCard>
      </div>

      <GlassCard
        title="Gastos por categoria"
        headerRight={categories.length > 0 ? <span className="text-sm font-semibold tabular-nums text-white">{formatBRL(totalCat)}</span> : undefined}
        body={categories.length ? "padded" : "none"}
      >
        {categories.length === 0 ? (
          <GlassEmpty lottie="/lottie/empty-finance.lottie" text="Nenhum gasto neste mês." />
        ) : (
          <>
            <div className="mb-3 mt-1 flex h-3.5 gap-[3px]" aria-hidden>
              {categories.map((c) => (
                <div key={c.key} className="min-w-[3px] rounded" style={{ flex: `${c.total} 1 0`, backgroundColor: c.color }} />
              ))}
            </div>
            <ul className="-mx-2 space-y-0.5">
              {categories.map((c) => (
                <li key={c.key}>
                  <Link
                    href={catHref(c.key)}
                    className="flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors hover:bg-white/8 focus-visible:bg-white/8 focus-visible:outline-none"
                  >
                    <span
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
                      style={{ backgroundColor: `${c.color}29`, color: c.color }}
                    >
                      <EntityIcon value={c.icon} size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-white">{c.name}</span>
                      <span className="block text-xs tabular-nums text-white/55">{Math.round(c.share * 100)}% do mês</span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-white">{formatBRL(c.total)}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-white/35" />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </GlassCard>
    </Reveal>
  );
}
