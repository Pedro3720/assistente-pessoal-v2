# Onda 30: rosca dos maiores gastos no Dashboard, plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o anel de porcentagem do card "Finanças do mês" do Dashboard por uma rosca com as 4 maiores categorias de gasto e "Outros".

**Architecture:** Função pura `topSpend` (testada) sobre o `categoryTotals` existente; `getDashboardData` devolve `finance.topSpend`; componente server `SpendDonut` desenha a rosca em SVG e a legenda com links.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Tailwind v4, node --test com `scripts/ts-hooks.mjs`.

## Global Constraints
- Spec: `docs/superpowers/specs/2026-12-08-onda30-dashboard-visual-design.md`.
- Os 4 cards do topo não mudam.
- Cor de "Outros": `#64748b`. Link da categoria: `/financas?aba=lancamentos&cat=<key>`.
- Nunca usar travessão (— ou –) em texto visível. Dados de teste fictícios. Sem migração.
- Validação: `npm test`, `npx tsc --noEmit`, `npm run build`, conferência no app (desktop e 375px).

---

### Task 1: `topSpend`

**Files:** Create `src/lib/finance/top-spend.ts`; Test `scripts/top-spend.test.mjs`.

**Interfaces:** Produces `topSpend(totals: CategoryTotal[], n: number): CategoryTotal[]` (tipo de `src/lib/finance/category-totals.ts`).

- [ ] Teste que falha:

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/top-spend.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { topSpend } from "../src/lib/finance/top-spend.ts";

const c = (key, total, share) => ({ key, name: `Cat ${key}`, icon: "tag", total, share, color: "#000" });

test("menos categorias que n: devolve como está, sem Outros", () => {
  assert.deepEqual(topSpend([c("1", 60, 0.6), c("2", 40, 0.4)], 4).map((x) => x.key), ["1", "2"]);
});

test("mais que n: junta o resto em Outros", () => {
  const out = topSpend([c("1", 50, 0.5), c("2", 20, 0.2), c("3", 15, 0.15), c("4", 10, 0.1), c("5", 3, 0.03), c("6", 2, 0.02)], 4);
  assert.deepEqual(out.map((x) => x.key), ["1", "2", "3", "4", "outros"]);
  const o = out[4];
  assert.equal(o.name, "Outros");
  assert.equal(o.total, 5);
  assert.ok(Math.abs(o.share - 0.05) < 1e-9);
  assert.equal(o.color, "#64748b");
});

test("exatamente n e lista vazia", () => {
  assert.equal(topSpend([c("1", 1, 0.25), c("2", 1, 0.25), c("3", 1, 0.25), c("4", 1, 0.25)], 4).length, 4);
  assert.deepEqual(topSpend([], 4), []);
});
```

- [ ] Rodar: FALHA (módulo não existe).
- [ ] Implementar:

```ts
import type { CategoryTotal } from "./category-totals";

/** As n maiores categorias de gasto e, se sobrar alguma, uma fatia "Outros" com o resto (Onda 30). */
export function topSpend(totals: CategoryTotal[], n: number): CategoryTotal[] {
  if (totals.length <= n) return totals;
  const rest = totals.slice(n);
  const outros: CategoryTotal = {
    key: "outros",
    name: "Outros",
    icon: "tag",
    total: Math.round(rest.reduce((s, t) => s + t.total, 0) * 100) / 100,
    share: rest.reduce((s, t) => s + t.share, 0),
    color: "#64748b",
  };
  return [...totals.slice(0, n), outros];
}
```

- [ ] Rodar o teste e `npm test`: PASSA. Commit `feat(dashboard): soma dos maiores gastos com Outros`.

### Task 2: dados, rosca e card

**Files:** Modify `src/lib/data/dashboard.ts`; Create `src/components/dashboard/spend-donut.tsx`; Modify `src/app/(app)/page.tsx`.

**Interfaces:** Consumes `topSpend` (Task 1) e `categoryTotals(transactions, categories)`; Produces `DashboardData.finance.topSpend: CategoryTotal[]`.

- [ ] Em `getDashboardData`: `import { categoryTotals } from "@/lib/finance/category-totals"; import { topSpend } from "@/lib/finance/top-spend";` e no retorno, dentro de `finance`: `topSpend: topSpend(categoryTotals(finance.monthTransactions, finance.categories), 4),`.
- [ ] `src/components/dashboard/spend-donut.tsx` (server component):

```tsx
import { Link } from "next-view-transitions";
import type { CategoryTotal } from "@/lib/finance/category-totals";
import { formatBRL } from "@/lib/money";

const R = 64;
const r = 40;
const GAP = 0.025;

function slice(a0: number, a1: number) {
  const p = (rad: number, ang: number) => `${(70 + rad * Math.cos(ang)).toFixed(2)} ${(70 + rad * Math.sin(ang)).toFixed(2)}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${p(R, a0)} A${R} ${R} 0 ${large} 1 ${p(R, a1)} L${p(r, a1)} A${r} ${r} 0 ${large} 0 ${p(r, a0)}Z`;
}

/** Rosca dos maiores gastos do mês (Onda 30), com a legenda ao lado. */
export function SpendDonut({ items, total }: { items: CategoryTotal[]; total: number }) {
  let a = -Math.PI / 2;
  const one = items.length === 1;
  const paths = items.map((it) => {
    const sweep = it.share * 2 * Math.PI;
    const d = one ? null : slice(a + GAP / 2, a + sweep - GAP / 2);
    a += sweep;
    return { it, d };
  });
  const money = formatBRL(total).replace(/^R\$\s?/, "");
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 140 140" className="h-28 w-28 shrink-0 md:h-[140px] md:w-[140px]" role="img" aria-label="Maiores gastos do mês">
        {one ? (
          <circle cx="70" cy="70" r={(R + r) / 2} fill="none" stroke={items[0].color} strokeWidth={R - r} />
        ) : (
          paths.map(({ it, d }) => <path key={it.key} d={d!} fill={it.color} />)
        )}
        <text x="70" y="64" textAnchor="middle" className="fill-white/60" fontSize="10">Saiu</text>
        <text x="70" y="82" textAnchor="middle" className="fill-white" fontSize="14" fontWeight="700" style={{ fontFamily: "var(--font-display)" }}>{money}</text>
      </svg>
      <ul className="min-w-0 flex-1 space-y-1">
        {items.map((it) => {
          const body = (
            <>
              <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: it.color }} />
              <span className="min-w-0 flex-1 truncate">{it.name}</span>
              <span className="shrink-0 font-semibold tabular-nums">{formatBRL(it.total).replace(/^R\$\s?/, "")}</span>
              <span className="w-8 shrink-0 text-right text-white/55 tabular-nums">{Math.round(it.share * 100)}%</span>
            </>
          );
          const cls = "flex items-center gap-2 rounded-lg px-1.5 py-1 text-xs md:text-[13px]";
          return (
            <li key={it.key}>
              {it.key === "outros" || it.key === "none" ? (
                <div className={cls}>{body}</div>
              ) : (
                <Link href={`/financas?aba=lancamentos&cat=${it.key}`} className={`${cls} hover:bg-white/10`}>{body}</Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
```

- [ ] Em `src/app/(app)/page.tsx`, no card "Finanças do mês": cabeçalho com título e `CardLink href="/financas">Ver resumo</CardLink>`; subtítulo `text-xs text-white/65` "Maiores gastos"; `topSpend.length === 0` mostra "Nenhum gasto neste mês ainda." senão `<SpendDonut items={topSpend} total={expense} />`; manter o bloco de Receitas, Despesas e Saldo. Remover `R`, `C`, `spent`, `noIncome` e o SVG do anel.
- [ ] `npx tsc --noEmit`, `npm test`, `npm run build`, `rg "—|–"` nos arquivos alterados.
- [ ] Conferir no app (1440 e 375): rosca com as 4 maiores e Outros, total no meio, legenda sem estourar, clicar numa categoria abre Lançamentos filtrado.
- [ ] Commit `feat(dashboard): rosca dos maiores gastos em Finanças do mês`.

### Task 3: registros
- [ ] HANDOFF (seção 3.35 e Estado atual) e Obsidian `Projetos/Zênite.md` com histórico datado. Commit `docs: HANDOFF da Onda 30`.
