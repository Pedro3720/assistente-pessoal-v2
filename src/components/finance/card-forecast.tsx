import { ROW } from "@/components/immersive";
import { formatBRL } from "@/lib/money";
import type { ForecastRow } from "@/lib/finance/forecast";

/**
 * Projeção das próximas faturas do cartão aberto: uma linha por ciclo futuro,
 * com o mês à esquerda e o total à direita. `rows` já vem pronto do servidor
 * (financas/page.tsx), montado por `buildCardForecast`.
 *
 * O texto abaixo da lista não é decorativo: a soma só enxerga o que já está
 * lançado no banco (parcelas futuras e contas mensais no cartão), não é uma
 * previsão de gasto. Sem ele, um número que parece completo sem ser passa a
 * impressão errada.
 */
export function CardForecast({ rows }: { rows: ForecastRow[] }) {
  if (rows.length === 0) return null;

  return (
    <div>
      <h3 className="px-1 pb-2 text-xs font-semibold uppercase tracking-wider text-white/55">Próximas faturas</h3>

      <div className="space-y-1">
        {rows.map((r, i) => (
          <div key={i} className={`${ROW} text-sm`}>
            <span className="min-w-0 flex-1">{r.label.charAt(0).toUpperCase() + r.label.slice(1)}</span>
            <span className="w-28 shrink-0 text-right font-semibold tabular-nums text-white">{formatBRL(r.total)}</span>
          </div>
        ))}
      </div>

      <p className="mt-2 px-1 text-xs text-white/60">
        Só considera o que já está lançado: parcelas e contas mensais no cartão. Não estima gasto novo.
      </p>
    </div>
  );
}
