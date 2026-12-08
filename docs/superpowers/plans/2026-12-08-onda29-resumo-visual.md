# Visual do Resumo de Finanças (Onda 29) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o card do mês por "Ritmo do mês" (gasto acumulado com a linha do mês anterior) e o card de categorias por barra empilhada e lista com ícone colorido que leva aos lançamentos filtrados.

**Architecture:** Função pura `spendPace`/`paceComparison` (`src/lib/finance/spend-pace.ts`) calcula as séries; a página busca o mês anterior (`getMonthSpendRows`) e passa as séries ao `SummaryView`, que desenha o gráfico num componente client (`SpendPaceChart`) e a lista com links `?aba=lancamentos&cat=`. A aba Lançamentos lê `?cat=`.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Tailwind v4, SVG à mão (sem biblioteca de gráfico). Testes `node --test`.

Spec: `docs/superpowers/specs/2026-12-08-onda29-resumo-visual-design.md`.

## Global Constraints

- Regra de "Saiu": compra soma, estorno no cartão (`isCardCredit`) subtrai, transferência e pagamento de fatura ficam fora.
- Texto visível em pt-BR sem travessão (`—`/`–`). Varredura `rg "—|–" src`.
- Cores: vermelho `#f87171`, verde `#34d399`, mês passado `rgb(255 255 255 / 0.4)` tracejado.
- Paleta de categorias com 12 cores: as 8 atuais e `#06b6d4`, `#84cc16`, `#d946ef`, `#6366f1`.
- Nada de gravar no banco em teste ou verificação.
- Validação: `npm test`, `npx tsc --noEmit`, `npm run build`.

---

### Task 1: Séries do ritmo do mês

**Files:**
- Create: `src/lib/finance/spend-pace.ts`
- Test: `scripts/spend-pace.test.mjs`

**Interfaces:**
- Produces: `PaceTx`, `daysInMonth(year, month): number`, `spendPace(txs, year, month, lastDay): number[]`,
  `paceComparison(pace, prevPace, sameDay): { diff: number; sameDay: boolean; same: boolean } | null`

- [ ] **Step 1: Teste**

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/spend-pace.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { spendPace, paceComparison, daysInMonth } from "../src/lib/finance/spend-pace.ts";

const t = (p) => ({ amount: 0, type: "expense", card_id: null, is_transfer: false, is_card_payment: false, occurred_on: "2026-12-01", ...p });

test("spendPace acumula a regra de Saiu dia a dia", () => {
  const pace = spendPace(
    [
      t({ amount: 100, occurred_on: "2026-12-01" }),
      t({ amount: 50, card_id: 7, occurred_on: "2026-12-03" }),
      t({ amount: 30, type: "income", card_id: 7, occurred_on: "2026-12-03" }),
      t({ amount: 999, is_transfer: true, occurred_on: "2026-12-02" }),
      t({ amount: 999, is_card_payment: true, card_id: 7, occurred_on: "2026-12-02" }),
      t({ amount: 500, type: "income", occurred_on: "2026-12-02" }),
      t({ amount: 40, occurred_on: "2026-12-05" }),
      t({ amount: 70, occurred_on: "2026-11-30" }),
    ],
    2026, 12, 4
  );
  assert.deepEqual(pace, [100, 100, 120, 120]);
});

test("spendPace nunca fica negativo", () => {
  const pace = spendPace([t({ amount: 30, type: "income", card_id: 7 }), t({ amount: 10, occurred_on: "2026-12-02" })], 2026, 12, 2);
  assert.deepEqual(pace, [0, 10]);
});

test("daysInMonth", () => {
  assert.equal(daysInMonth(2026, 12), 31);
  assert.equal(daysInMonth(2027, 2), 28);
});

test("paceComparison no mesmo dia e no mês inteiro", () => {
  assert.deepEqual(paceComparison([10, 50], [5, 20, 80], true), { diff: 30, sameDay: true, same: false });
  assert.deepEqual(paceComparison([10, 50], [5, 20, 80], false), { diff: -30, sameDay: false, same: false });
  assert.deepEqual(paceComparison([10, 20.5], [5, 20], true), { diff: 0.5, sameDay: true, same: true });
  assert.equal(paceComparison([10], null, true), null);
  assert.equal(paceComparison([10], [], true), null);
});
```

- [ ] **Step 2: Rodar e ver falhar** (`node --import ./scripts/ts-hooks.mjs --test scripts/spend-pace.test.mjs`)

- [ ] **Step 3: Implementar `src/lib/finance/spend-pace.ts`**

```ts
import { isCardCredit } from "./card-credit";

/** O mínimo de um lançamento para o ritmo do mês. */
export type PaceTx = {
  amount: number;
  type: string;
  card_id: number | null;
  is_transfer: boolean;
  is_card_payment: boolean;
  occurred_on: string;
};

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Gasto acumulado por dia (índice 0 = dia 1) até `lastDay`, com a regra de "Saiu" (month-totals.ts): compra
 * soma, estorno no cartão subtrai, transferência e pagamento de fatura ficam fora. Nunca abaixo de zero.
 */
export function spendPace(txs: PaceTx[], year: number, month: number, lastDay: number): number[] {
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  const daily = new Array<number>(Math.max(lastDay, 0)).fill(0);
  for (const t of txs) {
    if (t.is_transfer || t.is_card_payment || !t.occurred_on.startsWith(prefix)) continue;
    const day = Number(t.occurred_on.slice(8, 10));
    if (day < 1 || day > lastDay) continue;
    const v = Number(t.amount) || 0;
    if (isCardCredit(t)) daily[day - 1] -= v;
    else if (t.type === "expense") daily[day - 1] += v;
  }
  let acc = 0;
  return daily.map((d) => (acc = Math.max(acc + d, 0)));
}

/**
 * Diferença do gasto deste mês para o mês anterior: no mesmo dia (`sameDay`, mês atual) ou no mês inteiro.
 * `same` quando a diferença é menor que R$ 1. null sem dados para comparar.
 */
export function paceComparison(
  pace: number[],
  prevPace: number[] | null,
  sameDay: boolean
): { diff: number; sameDay: boolean; same: boolean } | null {
  if (!prevPace || prevPace.length === 0 || pace.length === 0) return null;
  const ref = sameDay ? prevPace[Math.min(pace.length, prevPace.length) - 1] : prevPace[prevPace.length - 1];
  const diff = Math.round((pace[pace.length - 1] - ref) * 100) / 100;
  return { diff, sameDay, same: Math.abs(diff) < 1 };
}
```

- [ ] **Step 4: `npm test`** (tudo passa).
- [ ] **Step 5: Commit** `feat(financas): séries do ritmo do mês`

---

### Task 2: Dados, gráfico, categorias e filtro por URL

**Files:**
- Modify: `src/lib/data/finance.ts` (nova `getMonthSpendRows`)
- Modify: `src/app/(app)/financas/page.tsx` (ramo `resumo`)
- Create: `src/components/finance/spend-pace-chart.tsx`
- Modify: `src/components/finance/summary-view.tsx`
- Modify: `src/lib/finance/category-totals.ts` (`PALETTE`)
- Modify: `src/components/finance/transactions-view.tsx` (estado `cat`)

**Interfaces:**
- Consumes: Task 1.
- Produces: `getMonthSpendRows(year, month): Promise<PaceTx[]>`; `SpendPaceChart({ pace, prevPace, totalDays, entrou })`;
  `SummaryView` ganha `pace: number[]`, `prevPace: number[] | null`, `totalDays: number`, `isCurrentMonth: boolean`, `offset: number`.

- [ ] **Step 1: `getMonthSpendRows`** em `src/lib/data/finance.ts` (import `type PaceTx` de `@/lib/finance/spend-pace`):

```ts
/** Lançamentos de um mês só com as colunas do ritmo do mês (linha do mês anterior no Resumo). */
export async function getMonthSpendRows(year: number, month: number): Promise<PaceTx[]> {
  const supabase = await createClient();
  const { start, end } = monthBounds(year, month);
  const { data, error } = await supabase
    .from("transactions")
    .select("amount,type,card_id,is_transfer,is_card_payment,occurred_on")
    .gte("occurred_on", start)
    .lte("occurred_on", end);
  if (error) throw new Error(error.message);
  return (data ?? []) as PaceTx[];
}
```

- [ ] **Step 2: Página** (`page.tsx`, ramo `resumo`): importar `getMonthSpendRows`, `spendPace`, `daysInMonth`; antes do `body =`:

```ts
    const prevYm = shiftMonth(year, month, -1);
    const prevRows = await getMonthSpendRows(prevYm.year, prevYm.month).catch(() => null);
    const totalDays = daysInMonth(year, month);
    const lastDay = offset === 0 ? Number(today.slice(8, 10)) : totalDays;
    const pace = spendPace(data.monthTransactions, year, month, lastDay);
    const prevPace = prevRows ? spendPace(prevRows, prevYm.year, prevYm.month, daysInMonth(prevYm.year, prevYm.month)) : null;
```

e passar `pace={pace} prevPace={prevPace} totalDays={totalDays} isCurrentMonth={offset === 0} offset={offset}` ao `SummaryView`.

- [ ] **Step 3: `spend-pace-chart.tsx`** (client): SVG 320x130, área e linha `#f87171` até o último dia com ponto,
  linha do mês anterior tracejada branca 40%, linha verde pontilhada na altura de `entrou` (se > 0), dias 1, 15 e
  o último no eixo, `onPointerMove`/`onPointerDown`/`onPointerLeave` com linha vertical e balão
  "Dia N / Este mês: R$ / Mês passado: R$" (posição horizontal limitada entre 12% e 88%), legenda abaixo.
  Gradiente com `useId()`. Escala: `Math.max(entrou, ...pace, ...prevPace, 1) * 1.05`. (Código completo no commit.)

- [ ] **Step 4: `summary-view.tsx`**:
  - card do mês: três valores (`text-lg font-semibold`), `SpendPaceChart` ou "Nenhum gasto neste mês ainda." quando
    `entrou <= 0` e o acumulado é todo zero, frase de `paceComparison(pace, prevPace, isCurrentMonth)`, nota de
    fatura/transferência.
  - card de categorias: `headerRight` com o total; barra empilhada (`flex: total 1 0`, `min-width:3px`, gap 3px,
    altura 14px, cantos 4px); lista de todas as categorias, cada linha um `Link` (`next-view-transitions`) para
    `/financas?aba=lancamentos&cat=<key>` (+ `m` se `offset`), quadrado 36px `rounded-xl` com fundo `cor + "29"`
    e `EntityIcon` na cor, nome, "N% do mês", valor e `ChevronRight`.
- [ ] **Step 5: Paleta** em `category-totals.ts`: acrescentar `"#06b6d4", "#84cc16", "#d946ef", "#6366f1"`.
- [ ] **Step 6: Filtro por URL** em `transactions-view.tsx`:

```ts
  const catParam = searchParams.get("cat");
  const [cat, setCat] = useState(catParam ?? "");
  useEffect(() => {
    if (catParam !== null) setCat(catParam);
  }, [catParam]);
```

- [ ] **Step 7: Validar** `npm test`, `npx tsc --noEmit`, `npm run build`, `rg "—|–" src`; no navegador: Resumo
  (gráfico, balão, lista) e clique numa categoria abrindo Lançamentos filtrado.
- [ ] **Step 8: Commit** `feat(financas): Resumo com ritmo do mês e categorias em barra e lista`
