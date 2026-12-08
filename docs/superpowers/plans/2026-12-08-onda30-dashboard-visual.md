# Onda 30: Dashboard mais visual, plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Os 4 cards do topo do Dashboard passam a ter cor, selo e linha de contexto, e o card "Finanças do mês" troca o anel pelo ritmo compacto (gráfico da Onda 29).

**Architecture:** Lógica pura nova em `src/lib/dashboard/glance.ts` (testada com node --test). `getDashboardData` devolve os dados extras (ritmo, cartões, resumo das tarefas). Componente de UI novo `src/components/dashboard/glance-card.tsx`; o `StatCard` compartilhado não muda. `SpendPaceChart` é reaproveitado sem mudança.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Tailwind v4, node --test com `scripts/ts-hooks.mjs`.

## Global Constraints
- Spec: `docs/superpowers/specs/2026-12-08-onda30-dashboard-visual-design.md`.
- Nunca usar travessão (— ou –) em texto visível; varrer com `rg "—|–"` nos arquivos alterados.
- Cores: Eventos `#60a5fa`, Tarefas `#a78bfa`, Faturas `#fcd34d`; prioridades alta `#f87171`, média `#fbbf24`, baixa `#60a5fa`.
- Valor dos cards: `text-xl` no celular e `md:text-[28px]`, `tabular-nums`, `truncate`.
- Sem migração. Dados de teste fictícios (nunca dados reais de finanças).
- Validação: `npm test`, `npx tsc --noEmit`, `npm run build` e conferência no app (desktop e 375px).

---

### Task 1: lógica pura do resumo do Dashboard

**Files:**
- Create: `src/lib/dashboard/glance.ts`
- Test: `scripts/dashboard-glance.test.mjs`

**Interfaces:**
- Produces:
  - `type TaskGlance = { overdue: number; dueThisWeek: number; high: number; medium: number; low: number }`
  - `taskGlance(tasks: { status: string; priority: "high"|"medium"|"low"; due_on: string|null }[], today: string): TaskGlance` (ignora `status === "completed"`; semana = de `today` até `today + 6` dias)
  - `invoiceSplit<T extends { invoice: number }>(cards: T[]): T[]` (só fatura > 0, maior primeiro)
  - `balanceTone(income: number, expense: number): "deficit" | "surplus" | "even"`
  - `spentShare(income: number, expense: number): number | null`

- [ ] **Step 1: teste que falha** em `scripts/dashboard-glance.test.mjs`:

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/dashboard-glance.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { taskGlance, invoiceSplit, balanceTone, spentShare } from "../src/lib/dashboard/glance.ts";

const task = (p) => ({ status: "pending", priority: "medium", due_on: null, ...p });

test("taskGlance conta atrasadas, semana e prioridade só das pendentes", () => {
  const g = taskGlance(
    [
      task({ due_on: "2026-12-07", priority: "high" }),
      task({ due_on: "2026-12-08" }),
      task({ due_on: "2026-12-14", priority: "low" }),
      task({ due_on: "2026-12-15" }),
      task({}),
      task({ status: "completed", due_on: "2026-12-01", priority: "high" }),
    ],
    "2026-12-08"
  );
  assert.deepEqual(g, { overdue: 1, dueThisWeek: 2, high: 1, medium: 3, low: 1 });
});

test("taskGlance vira o mês na contagem da semana", () => {
  const g = taskGlance([task({ due_on: "2027-01-02" }), task({ due_on: "2027-01-03" })], "2026-12-28");
  assert.equal(g.dueThisWeek, 1);
});

test("invoiceSplit tira fatura zerada e ordena do maior para o menor", () => {
  const out = invoiceSplit([
    { name: "A", invoice: 0 },
    { name: "B", invoice: 50 },
    { name: "C", invoice: 200 },
  ]);
  assert.deepEqual(out.map((c) => c.name), ["C", "B"]);
});

test("balanceTone e spentShare", () => {
  assert.equal(balanceTone(100, 150), "deficit");
  assert.equal(balanceTone(150, 100), "surplus");
  assert.equal(balanceTone(100, 100), "even");
  assert.equal(spentShare(2246, 3492.88), 156);
  assert.equal(spentShare(0, 50), null);
});
```

- [ ] **Step 2:** `node --import ./scripts/ts-hooks.mjs --test scripts/dashboard-glance.test.mjs` → FALHA (módulo não existe).

- [ ] **Step 3: implementação** `src/lib/dashboard/glance.ts`:

```ts
/** Resumos do Dashboard (Onda 30): contas puras, sem acesso a banco. */
export type TaskGlance = { overdue: number; dueThisWeek: number; high: number; medium: number; low: number };

type GlanceTask = { status: string; priority: "high" | "medium" | "low"; due_on: string | null };

function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function taskGlance(tasks: GlanceTask[], today: string): TaskGlance {
  const weekEnd = addDays(today, 6);
  const g: TaskGlance = { overdue: 0, dueThisWeek: 0, high: 0, medium: 0, low: 0 };
  for (const t of tasks) {
    if (t.status === "completed") continue;
    g[t.priority]++;
    if (!t.due_on) continue;
    if (t.due_on < today) g.overdue++;
    else if (t.due_on <= weekEnd) g.dueThisWeek++;
  }
  return g;
}

export function invoiceSplit<T extends { invoice: number }>(cards: T[]): T[] {
  return cards.filter((c) => c.invoice > 0).sort((a, b) => b.invoice - a.invoice);
}

export function balanceTone(income: number, expense: number): "deficit" | "surplus" | "even" {
  const diff = Math.round((income - expense) * 100);
  return diff < 0 ? "deficit" : diff > 0 ? "surplus" : "even";
}

export function spentShare(income: number, expense: number): number | null {
  return income > 0 ? Math.round((expense / income) * 100) : null;
}
```

- [ ] **Step 4:** rodar o teste → PASSA; `npm test` inteiro passa.
- [ ] **Step 5: commit** `feat(dashboard): contas do resumo dos cards`.

### Task 2: dados e telas do Dashboard

**Files:**
- Modify: `src/lib/data/dashboard.ts`
- Create: `src/components/dashboard/glance-card.tsx`
- Modify: `src/app/(app)/page.tsx`

**Interfaces:**
- Consumes: Task 1; `spendPace`, `daysInMonth` (`src/lib/finance/spend-pace.ts`); `getMonthSpendRows` (`src/lib/data/finance.ts`); `SpendPaceChart` (`src/components/finance/spend-pace-chart.tsx`, props `pace`, `prevPace`, `totalDays`, `entrou`).
- Produces: `DashboardData.finance` ganha `pace: number[]`, `prevPace: number[] | null`, `totalDays: number`, `cards: { id: number; name: string; color: string; invoice: number }[]`; `DashboardData.tasksGlance: TaskGlance`.

- [ ] **Step 1: dados** em `getDashboardData`:

```ts
// imports novos
import { getFinanceData, getMonthSpendRows } from "@/lib/data/finance";
import { spendPace, daysInMonth } from "@/lib/finance/spend-pace";
import { taskGlance } from "@/lib/dashboard/glance";

// depois do Promise.all
const prev = shiftMonth(year, month, -1);
const prevRows = await getMonthSpendRows(prev.year, prev.month).catch(() => null);
const totalDays = daysInMonth(year, month);
const pace = spendPace(finance.monthTransactions, year, month, Number(today.slice(8, 10)));
const prevPace = prevRows ? spendPace(prevRows, prev.year, prev.month, daysInMonth(prev.year, prev.month)) : null;

// no retorno, dentro de finance
pace, prevPace, totalDays,
cards: finance.cards.map((c) => ({ id: c.id, name: c.name, color: c.color, invoice: c.invoice })),
// e no topo do retorno
tasksGlance: taskGlance(tasks, today),
```

(`today` precisa ser calculado antes do `spendPace`; mover a linha `const today = todayISO();` para logo depois do `Promise.all`.)

- [ ] **Step 2: componente** `src/components/dashboard/glance-card.tsx` (server component, sem estado):

```tsx
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "next-view-transitions";

/** Card do topo do Dashboard (Onda 30): ícone colorido, selo, valor, rótulo e contexto. */
export function GlanceCard({
  href, icon: Icon, color, badge, value, label, valueClass = "text-white", children,
}: {
  href: string;
  icon: LucideIcon;
  color: string;
  badge?: { text: string; color: string } | null;
  value: ReactNode;
  label: string;
  valueClass?: string;
  children?: ReactNode;
}) {
  return (
    <Link href={href} className="imm-glass flex h-full min-w-0 flex-col gap-3 rounded-3xl p-4 transition-colors hover:bg-white/5 md:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${color}29` }}>
          <Icon className="h-4 w-4" style={{ color }} strokeWidth={1.9} />
        </span>
        {badge && (
          <span className="truncate rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: `${badge.color}29`, color: badge.color }}>
            {badge.text}
          </span>
        )}
      </div>
      <div className="min-w-0">
        <div className={`truncate text-xl font-bold leading-none tracking-tight tabular-nums md:text-[28px] ${valueClass}`} style={{ fontFamily: "var(--font-display)" }}>
          {value}
        </div>
        <p className="mt-1.5 text-xs text-white/70 md:text-sm">{label}</p>
      </div>
      {children && <div className="mt-auto min-w-0 text-xs text-white/65">{children}</div>}
    </Link>
  );
}
```

- [ ] **Step 3: página** `src/app/(app)/page.tsx`:
  - Trocar o bloco `StatStrip` por um grid `grid grid-cols-2 gap-3 lg:grid-cols-4` (dentro de `<Reveal stagger y={0}>`) com 4 `GlanceCard`:
    - Saldo: `color` `#f87171` se `balanceTone === "deficit"`, `#34d399` se `"surplus"`, `#ffffff` se `"even"`; `valueClass` `text-negative`/`text-positive`/`text-white`; selo "Saiu mais que entrou" (`#f87171`) ou "Sobrando" (`#34d399`), nenhum em `"even"`; filho: `Entrou <b class="text-positive">{formatBRL(income) sem centavos}</b> · Saiu <b class="text-negative">...</b>` (usar `Math.round` e `toLocaleString("pt-BR")`).
    - Eventos: `#60a5fa`; selo "Hoje livre" (`#cbd5e1`) se `eventsTodayCount === 0`; filho: `upcoming[0]` ? `Próximo: {dayLabel(date)} {time}, {title}` em `<p className="truncate">` com bolinha da cor do evento : "Nada marcado".
    - Tarefas: `#a78bfa`; selo `{overdue} atrasada(s)` (`#f87171`) se `overdue > 0`; filho: barra `flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-white/12` com segmentos `flex: n` de alta/média/baixa (só se pendentes > 0) e linha `"{n} vence(m) nesta semana"` ou `"Nada vence nesta semana"`.
    - Faturas: `#fcd34d`, `valueClass="text-amber-300"`; filho: `invoiceSplit(cards)` vazio → "Nenhuma fatura aberta"; senão barra com segmentos `flex: invoice` na cor do cartão e legenda em linha (`flex flex-wrap gap-x-2`) com bolinha, nome e valor sem centavos.
    - Valores com `AnimatedNumber` (`currency` para Saldo e Faturas).
  - Trocar o card "Finanças do mês" por:
    - Cabeçalho `GlassCard`-like: título "Finanças do mês" + `CardLink href="/financas">Ver resumo</CardLink>`.
    - Linha "Saiu até hoje" + `AnimatedNumber value={expense} currency` em `text-[28px] font-bold text-negative`, e selo `{spentShare}% do que entrou` (vermelho se > 100, âmbar se 80 a 100, verde abaixo) quando `spentShare !== null`.
    - `semMovimento = income <= 0 && pace.every(v => v === 0)`: mostra "Nenhum gasto neste mês ainda."; senão `<SpendPaceChart pace prevPace totalDays entrou={income} />`.
    - Rodapé com borda: "Entrou" (verde) e "Saldo do mês" (vermelho se < 0, verde se não).
    - Remover constantes do anel (`R`, `C`, `spent`, `incPct`, `expPct`, `totalMov`, `noIncome`) e imports sem uso (`StatStrip`, `StatCard`, `TrendingUp`, `TrendingDown`).
- [ ] **Step 4:** `npx tsc --noEmit`, `npm test`, `npm run build`, `rg "—|–"` nos arquivos alterados.
- [ ] **Step 5:** conferir no app (desktop 1440 e celular 375): nada estoura, selos certos, gráfico com detalhe ao passar o mouse, links funcionam.
- [ ] **Step 6: commit** `feat(dashboard): cards do topo com contexto e Finanças do mês com ritmo`.

### Task 3: registros
- [ ] HANDOFF: nova seção 3.35 Onda 30 e linha no Estado atual; Obsidian `Projetos/Zênite.md` com histórico datado.
- [ ] Commit `docs: HANDOFF da Onda 30`.
