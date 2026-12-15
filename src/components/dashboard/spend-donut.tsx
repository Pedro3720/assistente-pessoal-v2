"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { Link } from "next-view-transitions";
import type { CategoryTotal } from "@/lib/finance/category-totals";
import { donutArcs } from "@/lib/finance/donut";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

const R = 62;
const W = 11;
const W_ACTIVE = 15;
const GAP = 5;
const C = 2 * Math.PI * R;

const plain = (v: number) => formatBRL(v).replace(/^R\$\s?/, "");
const short = (s: string) => (s.length > 16 ? `${s.slice(0, 15)}...` : s);
/** Valor do centro: 22 até 8 caracteres ("5.534,89"), 19 acima, para não encostar no anel. */
const valueSize = (v: string) => (v.length > 8 ? 19 : 22);
const isLink = (key: string) => key !== "outros" && key !== "none";

/** Rosca dos maiores gastos do mês (Onda 33): anel fino, centro grande, legenda em duas linhas e destaque por categoria. */
export function SpendDonut({ items, total }: { items: CategoryTotal[]; total: number }) {
  const [active, setActive] = useState<number | null>(null);
  const [drawn, setDrawn] = useState(false);
  // toque: o primeiro destaca, o segundo abre o link (guardado no pointerdown, antes do foco mudar o destaque)
  const touch = useRef<{ k: number; wasActive: boolean } | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const arcs = donutArcs(items.map((it) => it.share), { radius: R, width: W, gapDeg: GAP });
  const cur = active === null ? null : items[active];
  const value = plain(cur ? cur.total : total);
  const live = cur ? `${cur.name}: ${value}, ${Math.round(cur.share * 100)}% do total` : `Saiu ${value}`;

  const hoverOn = (k: number) => (e: PointerEvent) => {
    if (e.pointerType === "mouse") setActive(k);
  };
  const hoverOff = (e: PointerEvent) => {
    if (e.pointerType === "mouse") setActive(null);
  };
  const onDown = (k: number) => (e: PointerEvent) => {
    touch.current = e.pointerType === "mouse" ? null : { k, wasActive: active === k };
  };
  const onLinkClick = (k: number) => (e: MouseEvent) => {
    const t = touch.current;
    touch.current = null;
    if (t && t.k === k && !t.wasActive) {
      e.preventDefault();
      setActive(k);
    }
  };
  const toggle = (k: number) => () => setActive((a) => (a === k ? null : k));

  return (
    // a legenda vai ao lado só quando o próprio card tem espaço (340px) (no Dashboard ele estreita em telas médias)
    <div className="@container">
    <div className="flex flex-col items-center gap-3 @[340px]:flex-row @[340px]:items-start">
      <svg viewBox="0 0 160 160" className="h-40 w-40 shrink-0 @[340px]:h-36 @[340px]:w-36 @[380px]:h-40 @[380px]:w-40" role="img" aria-label="Maiores gastos do mês">
        <circle cx="80" cy="80" r={R} fill="none" stroke="rgb(255 255 255 / 0.06)" strokeWidth={W} />
        {arcs.map((arc, k) => (
          <circle
            key={items[k].key}
            cx="80"
            cy="80"
            r={R}
            fill="none"
            stroke={items[k].color}
            strokeWidth={active === k ? W_ACTIVE : W}
            strokeLinecap={items.length === 1 ? "butt" : "round"}
            transform={`rotate(${arc.startDeg} 80 80)`}
            className="cursor-pointer [transition:stroke-dasharray_700ms_ease-out,stroke-width_200ms,opacity_200ms]"
            style={{ strokeDasharray: `${drawn ? arc.length : 0} ${C}`, opacity: !drawn ? 0 : active === null || active === k ? 1 : 0.35 }}
            onPointerEnter={hoverOn(k)}
            onPointerLeave={hoverOff}
            onClick={toggle(k)}
          />
        ))}
        {/* centro: só o rótulo e o valor, grandes (o % fica na legenda) */}
        <text x="80" y="72" textAnchor="middle" fill={cur ? cur.color : "rgb(255 255 255 / 0.65)"} fontSize={cur ? 12 : 13} fontWeight={cur ? 600 : 400}>
          {cur ? short(cur.name) : "Saiu"}
        </text>
        <text x="80" y="96" textAnchor="middle" fill="#fff" fontSize={valueSize(value)} fontWeight="700" style={{ fontFamily: "var(--font-display)" }}>
          {value}
        </text>
      </svg>
      <span className="sr-only" aria-live="polite">{live}</span>
      <ul className="w-full min-w-0 flex-1 space-y-0.5">
        {items.map((it, k) => {
          const body = (
            <>
              <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: it.color }} />
              <span className="min-w-0 flex-1">
                <span className="block text-xs leading-tight text-white md:text-[13px]">{it.name}</span>
                <span className="mt-0.5 block whitespace-nowrap text-[11px] tabular-nums text-white/55 md:text-[11.5px]">
                  <span className="font-semibold text-white">{plain(it.total)}</span> · {Math.round(it.share * 100)}%
                </span>
              </span>
            </>
          );
          const cls = cn("flex items-start gap-2 rounded-lg px-1.5 py-1 transition-colors", active === k ? "bg-white/8" : "hover:bg-white/8");
          const events = {
            onPointerEnter: hoverOn(k),
            onPointerLeave: hoverOff,
            onPointerDown: onDown(k),
            onFocus: () => setActive(k),
            onBlur: () => setActive(null),
          };
          return (
            <li key={it.key}>
              {isLink(it.key) ? (
                <Link href={`/financas?aba=lancamentos&cat=${it.key}`} className={cls} {...events} onClick={onLinkClick(k)}>
                  {body}
                </Link>
              ) : (
                <div className={cn(cls, "cursor-pointer")} tabIndex={0} {...events} onClick={toggle(k)}>
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
    </div>
  );
}
