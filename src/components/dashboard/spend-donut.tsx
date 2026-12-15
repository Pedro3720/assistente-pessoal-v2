import { Link } from "next-view-transitions";
import type { CategoryTotal } from "@/lib/finance/category-totals";
import { formatBRL } from "@/lib/money";

const R = 64;
const r = 40;
const GAP = 0.025;

const plain = (v: number) => formatBRL(v).replace(/^R\$\s?/, "");

function slice(a0: number, a1: number) {
  const p = (rad: number, ang: number) => `${(70 + rad * Math.cos(ang)).toFixed(2)} ${(70 + rad * Math.sin(ang)).toFixed(2)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${p(R, a0)} A${R} ${R} 0 ${large} 1 ${p(R, a1)} L${p(r, a1)} A${r} ${r} 0 ${large} 0 ${p(r, a0)}Z`;
}

/** Rosca dos maiores gastos do mês (Onda 30), com a legenda ao lado. */
export function SpendDonut({ items, total }: { items: CategoryTotal[]; total: number }) {
  let a = -Math.PI / 2;
  const one = items.length === 1;
  const slices = items.map((it) => {
    const sweep = it.share * 2 * Math.PI;
    const d = slice(a + GAP / 2, a + sweep - GAP / 2);
    a += sweep;
    return { it, d };
  });

  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row">
      <svg viewBox="0 0 140 140" className="h-32 w-32 shrink-0 sm:h-28 sm:w-28 xl:h-32 xl:w-32" role="img" aria-label="Maiores gastos do mês">
        {one ? (
          <circle cx="70" cy="70" r={(R + r) / 2} fill="none" stroke={items[0].color} strokeWidth={R - r} />
        ) : (
          slices.map(({ it, d }) => <path key={it.key} d={d} fill={it.color} />)
        )}
        <text x="70" y="64" textAnchor="middle" fill="rgb(255 255 255 / 0.6)" fontSize="10">Saiu</text>
        <text x="70" y="82" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="700" style={{ fontFamily: "var(--font-display)" }}>
          {plain(total)}
        </text>
      </svg>
      <ul className="w-full min-w-0 flex-1 space-y-0.5">
        {items.map((it) => {
          const body = (
            <>
              <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: it.color }} />
              <span className="min-w-0 flex-1 truncate" title={it.name}>{it.name}</span>
              <span className="shrink-0 font-semibold tabular-nums">{plain(it.total)}</span>
              <span className="w-8 shrink-0 text-right text-white/55 tabular-nums">{Math.round(it.share * 100)}%</span>
            </>
          );
          const cls = "flex items-center gap-2 rounded-lg px-1.5 py-1 text-xs md:text-[13px]";
          return (
            <li key={it.key}>
              {it.key === "outros" || it.key === "none" ? (
                <div className={cls}>{body}</div>
              ) : (
                <Link href={`/financas?aba=lancamentos&cat=${it.key}`} className={`${cls} transition-colors hover:bg-white/10`}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
