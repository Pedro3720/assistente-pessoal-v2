# Rosca em anel fino Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar a rosca do card "Finanças do mês" por um anel fino de pontas redondas, legenda em duas linhas, selo "% das receitas" e destaque por categoria.

**Architecture:** A geometria das fatias e a conta do selo ficam em funções puras (`src/lib/finance/donut.ts`), com testes. O `SpendDonut` vira Client Component (estado do destaque) e continua desenhando o SVG à mão, sem biblioteca. O Dashboard só passa a receita do mês.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Tailwind 4, testes `node --test` com `scripts/ts-hooks.mjs`.

## Global Constraints

- Anel: `viewBox` 160x160, raio 62, traço 11 (ativo 15), respiro 5°, trilho `rgb(255 255 255 / 0.06)`, `stroke-linecap="round"`.
- Entrada: anel se desenha em 700 ms; destaque com transição de 200 ms. A regra global de `prefers-reduced-motion` em `globals.css` já zera as transições.
- Selo: "`N`% das receitas". Acima de 100: fundo `rgb(251 113 133 / 0.16)`, texto `#fda4af`. Até 100: fundo `rgb(74 222 128 / 0.14)`, texto `#86efac`. Receita 0: sem selo.
- Centro com destaque: nome (cortado em 18 caracteres com "..."), valor, "`P`% do total". Sem destaque: "Saiu" e o total.
- Legenda: nome inteiro em cima; "**valor** · %" embaixo. Link para `/financas?aba=lancamentos&cat=<id>`, menos "Outros" (`outros`) e "Sem categoria" (`none`).
- Toque: primeiro toque destaca, segundo abre o link.
- Nunca usar travessão (— ou –) em texto. Commit: `git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit -q -m "<msg>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 1: Geometria do anel e selo

**Files:**
- Create: `src/lib/finance/donut.ts`
- Test: `scripts/rosca.test.mjs`

**Interfaces:**
- Produces:
  - `donutArcs(shares: number[], opts: { radius: number; width: number; gapDeg: number }): { length: number; startDeg: number }[]` (`startDeg` é a rotação SVG: -90 é o topo)
  - `incomeShare(expense: number, income: number): { pct: number; over: boolean } | null`

- [ ] **Step 1: Teste que falha** (`scripts/rosca.test.mjs`)

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/rosca.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { donutArcs, incomeShare } from "../src/lib/finance/donut.ts";

const opts = { radius: 62, width: 11, gapDeg: 5 };
const C = 2 * Math.PI * 62;
const capDeg = (11 / C) * 360;
const deg = (len) => (len / C) * 360;

test("fatias seguidas: cada uma começa onde a anterior terminou, mais o respiro", () => {
  const arcs = donutArcs([0.4, 0.35, 0.25], opts);
  assert.equal(arcs.length, 3);
  assert.ok(Math.abs(arcs[0].startDeg - (-90 + 2.5 + capDeg / 2)) < 1e-9);
  for (let i = 1; i < arcs.length; i++) {
    const end = arcs[i - 1].startDeg + deg(arcs[i - 1].length) + capDeg / 2;
    assert.ok(Math.abs(arcs[i].startDeg - (end + 5 + capDeg / 2)) < 1e-9);
  }
  const sum = arcs.reduce((s, a) => s + deg(a.length) + capDeg + 5, 0);
  assert.ok(Math.abs(sum - 360) < 1e-9);
});

test("fatia minúscula fica com o comprimento mínimo e uma fatia só fecha o anel", () => {
  const arcs = donutArcs([0.995, 0.005], opts);
  assert.equal(arcs[1].length, 0.01);
  assert.deepEqual(donutArcs([1], opts), [{ length: C, startDeg: -90 }]);
});

test("selo: quanto das receitas já saiu", () => {
  assert.deepEqual(incomeShare(5534.89, 3291.42), { pct: 168, over: true });
  assert.deepEqual(incomeShare(1000, 2000), { pct: 50, over: false });
  assert.deepEqual(incomeShare(1000, 1000), { pct: 100, over: false });
  assert.equal(incomeShare(1000, 0), null);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --import ./scripts/ts-hooks.mjs --test scripts/rosca.test.mjs`
Expected: FAIL (módulo `donut.ts` não existe).

- [ ] **Step 3: `src/lib/finance/donut.ts`**

```ts
export type DonutArc = { length: number; startDeg: number };

/**
 * Fatias do anel em `stroke-dasharray`: comprimento visível do traço e rotação SVG de início (-90 é o topo,
 * sentido horário). As duas pontas redondas somam a largura do traço, então o comprimento já as desconta; fatia
 * menor que as pontas vira um ponto. Uma fatia só fecha o anel, sem respiro.
 */
export function donutArcs(shares: number[], opts: { radius: number; width: number; gapDeg: number }): DonutArc[] {
  const C = 2 * Math.PI * opts.radius;
  if (shares.length === 1) return [{ length: C, startDeg: -90 }];
  const capDeg = (opts.width / C) * 360;
  let a = -90;
  return shares.map((share) => {
    const sweep = share * 360;
    const visible = Math.max(sweep - opts.gapDeg - capDeg, 0);
    const arc = { length: Math.max((visible / 360) * C, 0.01), startDeg: a + opts.gapDeg / 2 + capDeg / 2 };
    a += sweep;
    return arc;
  });
}

/** Quanto das receitas do mês já saiu, em % arredondado. Null sem receita. */
export function incomeShare(expense: number, income: number): { pct: number; over: boolean } | null {
  if (!(income > 0)) return null;
  const pct = Math.round((expense / income) * 100);
  return { pct, over: pct > 100 };
}
```

- [ ] **Step 4: Rodar os testes**

Run: `npm test` e `npx tsc --noEmit`
Expected: todos passam (os de antes mais os 3 novos); tsc sem erro.

- [ ] **Step 5: Commit** `feat: geometria do anel fino e selo das receitas`

### Task 2: Componente da rosca

**Files:**
- Modify: `src/components/dashboard/spend-donut.tsx` (reescrito)
- Modify: `src/app/(app)/page.tsx:143`

**Interfaces:**
- Consumes: `donutArcs`, `incomeShare` (Task 1); `CategoryTotal` de `@/lib/finance/category-totals`.
- Produces: `SpendDonut({ items, total, income }: { items: CategoryTotal[]; total: number; income: number })`.

- [ ] **Step 1: `src/components/dashboard/spend-donut.tsx`** (arquivo inteiro)

```tsx
"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { Link } from "next-view-transitions";
import type { CategoryTotal } from "@/lib/finance/category-totals";
import { donutArcs, incomeShare } from "@/lib/finance/donut";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

const R = 62;
const W = 11;
const W_ACTIVE = 15;
const GAP = 5;
const C = 2 * Math.PI * R;

const plain = (v: number) => formatBRL(v).replace(/^R\$\s?/, "");
const short = (s: string) => (s.length > 18 ? `${s.slice(0, 17)}...` : s);
const isLink = (key: string) => key !== "outros" && key !== "none";

/** Rosca dos maiores gastos do mês (Onda 33): anel fino, legenda em duas linhas e destaque por categoria. */
export function SpendDonut({ items, total, income }: { items: CategoryTotal[]; total: number; income: number }) {
  const [active, setActive] = useState<number | null>(null);
  const [drawn, setDrawn] = useState(false);
  // toque: o primeiro destaca, o segundo abre o link (guardado no pointerdown, antes do foco mudar o destaque)
  const touch = useRef<{ k: number; wasActive: boolean } | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const arcs = donutArcs(items.map((it) => it.share), { radius: R, width: W, gapDeg: GAP });
  const share = incomeShare(total, income);
  const cur = active === null ? null : items[active];
  const badge = share ? `${share.pct}% das receitas` : null;
  const badgeW = badge ? badge.length * 4.4 + 12 : 0;
  const live = cur ? `${cur.name}: ${plain(cur.total)}, ${Math.round(cur.share * 100)}% do total` : `Saiu ${plain(total)}${badge ? `, ${badge}` : ""}`;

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
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
      <svg viewBox="0 0 160 160" className="h-32 w-32 shrink-0 sm:h-28 sm:w-28 xl:h-32 xl:w-32" role="img" aria-label="Maiores gastos do mês">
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
        {cur ? (
          <>
            <text x="80" y="70" textAnchor="middle" fill={cur.color} fontSize="10" fontWeight="600">{short(cur.name)}</text>
            <text x="80" y="89" textAnchor="middle" fill="#fff" fontSize="16" fontWeight="700" style={{ fontFamily: "var(--font-display)" }}>
              {plain(cur.total)}
            </text>
            <text x="80" y="104" textAnchor="middle" fill="rgb(255 255 255 / 0.55)" fontSize="8.5">{Math.round(cur.share * 100)}% do total</text>
          </>
        ) : (
          <>
            <text x="80" y={badge ? 72 : 76} textAnchor="middle" fill="rgb(255 255 255 / 0.6)" fontSize="10">Saiu</text>
            <text x="80" y={badge ? 90 : 94} textAnchor="middle" fill="#fff" fontSize="15" fontWeight="700" style={{ fontFamily: "var(--font-display)" }}>
              {plain(total)}
            </text>
            {badge && share && (
              <>
                <rect x={80 - badgeW / 2} y="98" width={badgeW} height="16" rx="8" fill={share.over ? "rgb(251 113 133 / 0.16)" : "rgb(74 222 128 / 0.14)"} />
                <text x="80" y="109.5" textAnchor="middle" fill={share.over ? "#fda4af" : "#86efac"} fontSize="8.5" fontWeight="600">{badge}</text>
              </>
            )}
          </>
        )}
      </svg>
      <span className="sr-only" aria-live="polite">{live}</span>
      <ul className="w-full min-w-0 flex-1 space-y-0.5">
        {items.map((it, k) => {
          const body = (
            <>
              <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: it.color }} />
              <span className="min-w-0 flex-1">
                <span className="block text-xs leading-tight text-white md:text-[13px]">{it.name}</span>
                <span className="mt-0.5 block text-[11px] tabular-nums text-white/55 md:text-[11.5px]">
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
  );
}
```

- [ ] **Step 2: Dashboard passa a receita.** Em `src/app/(app)/page.tsx`, a linha `<SpendDonut items={topSpend} total={expense} />` vira:

```tsx
              <SpendDonut items={topSpend} total={expense} income={income} />
```

- [ ] **Step 3: Verificar.** `npx tsc --noEmit`, `npm test`, `rg "—|–" src/components/dashboard src/lib/finance/donut.ts`. No app (dev server "zenite", aba seed, Dashboard):
  - anel, selo "168% das receitas" vermelho, legenda em duas linhas sem nome cortado;
  - mouse na legenda e na fatia: fatia cresce, as outras apagam, centro troca e volta;
  - Tab do teclado faz o mesmo;
  - em 375px (emulação mobile), primeiro toque destaca e o segundo abre os lançamentos.

- [ ] **Step 4: Commit** `feat: rosca do Dashboard em anel fino com destaque por categoria`

### Task 3: Registro

- [ ] `npm run build`; HANDOFF (nova seção 3.40 com o que mudou, arquivos, testes, branch `onda33-rosca`) e nota `D:\SegundoCerebro\Projetos\Zênite.md` (linha datada 15/12/2026).
- [ ] Commit `docs: rosca em anel fino no HANDOFF`; pedir o OK para mesclar.
