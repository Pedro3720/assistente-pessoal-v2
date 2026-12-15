# Parcela de compra antiga Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Na importação da fatura do cartão, reconhecer a parcela de compra antiga (data antes do período da fatura, sem número de parcela): "Já existe" quando a parcela está gravada; senão, perguntar "parcela __ de __".

**Architecture:** Regras puras em `src/lib/finance/old-installment.ts` (vencimento deduzido, marcação das linhas, comparação com as parcelas gravadas). `import-rows.ts` ganha o tipo de linha `old_installment` e a gravação; a janela Importar deduz o vencimento ao abrir o bloco, marca as linhas quando o cartão muda e mostra selo e campos.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, testes `node --test` com `scripts/ts-hooks.mjs`.

## Global Constraints

- Selo: `Parcela de compra antiga` (tom `warn`). Campos: `Parcela` [__] `de` [__].
- Sem número de parcela: grava como `normal` na data de fechamento desta fatura, com ` (parcela)` no fim da descrição.
- Erro de parcela incompleta ou inválida: `Confira a parcela das compras antigas: preencha parcela e total, ou deixe os dois vazios.`
- "Já existe": primeira palavra de `merchantKey` igual, valor com diferença de até R$ 0,10, parcela gravada (`installments > 1`) até 35 dias do fechamento desta fatura.
- Cartão sem ciclo: nada muda. Extrato de conta: nada muda.
- Nunca usar travessão (— ou –) em texto. Dados reais nunca entram em teste.
- Commit: `git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit -q -m "<msg>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 1: Regras da parcela antiga

**Files:**
- Create: `src/lib/finance/old-installment.ts`
- Modify: `src/lib/finance/import-rows.ts` (RowKind, ImportRow, base de `classifyRows`, `isPending`, `dupCandidates`, `toPayloadRows`)
- Modify: `src/lib/finance/reconcile.ts` (`invoiceEffect`)
- Test: `scripts/parcela-antiga.test.mjs`

**Interfaces:**
- Produces:
  - `inferDueDate(closingDay: number | null, dueDay: number | null, dates: string[]): string | null`
  - `markOldInstallments(rows: ImportRow[], window: { start: string; end: string } | null): ImportRow[]` (devolve o mesmo array quando nada muda)
  - `findOldInstallmentDups(rows: ImportRow[], existing: ExistingTx[], expectedDate: string): Set<string>`
  - `ImportRow.parcel: { no: number | null; total: number | null; closingDate: string } | null`
  - `RowKind` inclui `"old_installment"`

- [ ] **Step 1: Teste que falha** (`scripts/parcela-antiga.test.mjs`)

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/parcela-antiga.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyRows, isPending, toPayloadRows, dupCandidates } from "../src/lib/finance/import-rows.ts";
import { inferDueDate, markOldInstallments, findOldInstallmentDups } from "../src/lib/finance/old-installment.ts";
import { invoiceEffect } from "../src/lib/finance/reconcile.ts";

const ctx = { rules: [], history: {}, categories: [] };
const cards = [{ id: 11, name: "Cartão Teste", bank_id: null, last4: null }];
const fatura = (txs) => ({ layout: "bradesco-cartao", kind: "cartao", bank: null, holder: null, cardLast4: [], dueDate: "2027-01-08", total: null, txs });
const t = (o) => ({ installment: null, ...o });
const janela = { start: "2026-11-28", end: "2026-12-27" };

test("inferDueDate: fatura que contém a compra mais recente", () => {
  assert.equal(inferDueDate(27, 8, ["2026-11-28", "2026-12-09"]), "2027-01-08");
  assert.equal(inferDueDate(27, 8, ["2026-11-20"]), "2026-12-08");
  assert.equal(inferDueDate(5, 12, ["2026-12-15"]), "2027-01-12");
  assert.equal(inferDueDate(5, 12, ["2026-12-05"]), "2026-12-12");
  assert.equal(inferDueDate(null, 8, ["2026-12-09"]), null);
  assert.equal(inferDueDate(27, 8, []), null);
});

test("linha antes do período vira parcela antiga; dentro do período continua compra comum", () => {
  const rows = classifyRows(fatura([
    t({ id: "a", date: "2026-07-07", description: "LOJA EXEMPLO", amount: -400 }),
    t({ id: "b", date: "2026-12-07", description: "ACADEMIA EXEMPLO", amount: -130 }),
    t({ id: "c", date: "2026-07-10", description: "ESTORNO EXEMPLO", amount: 20 }),
  ]), ctx, [], cards);
  const out = markOldInstallments(rows, janela);
  assert.equal(out.find((r) => r.id === "a").kind, "old_installment");
  assert.deepEqual(out.find((r) => r.id === "a").parcel, { no: null, total: null, closingDate: "2026-12-27" });
  assert.equal(out.find((r) => r.id === "b").kind, "normal");
  assert.equal(out.find((r) => r.id === "c").kind, "normal");
  assert.equal(isPending(out.find((r) => r.id === "a")), true);
  assert.equal(dupCandidates(out).some((d) => d.id === "a"), false);
  // sem janela (cartão sem ciclo) nada muda, e a linha antiga volta a ser comum
  assert.equal(markOldInstallments(rows, null), rows);
  assert.equal(markOldInstallments(out, null).find((r) => r.id === "a").kind, "normal");
  // o que o usuário digitou fica quando a janela muda
  const typed = out.map((r) => (r.id === "a" ? { ...r, parcel: { ...r.parcel, no: 6, total: 12 } } : r));
  assert.deepEqual(markOldInstallments(typed, { start: "2026-11-28", end: "2026-12-26" }).find((r) => r.id === "a").parcel, { no: 6, total: 12, closingDate: "2026-12-26" });
});

test("Já existe: mesma loja, centavos de diferença, perto do fechamento", () => {
  const rows = markOldInstallments(classifyRows(fatura([
    t({ id: "a", date: "2026-07-07", description: "JIM.COM MARIA DE TESTE", amount: -400 }),
    t({ id: "b", date: "2026-08-09", description: "JIM.COM MARIA DE TESTE", amount: -180 }),
    t({ id: "c", date: "2026-11-09", description: "JIM.COM MARIA DE TESTE", amount: -166.09 }),
    t({ id: "d", date: "2026-10-31", description: "273 - LOJA-SC JOI", amount: -39.99 }),
    t({ id: "e", date: "2026-03-04", description: "FulanoTeste", amount: -298.95 }),
    t({ id: "f", date: "2026-10-01", description: "OUTRA LOJA", amount: -50 }),
  ]), ctx, [], cards), janela);
  const ex = (id, description, amount, occurred_on, installments = 8) => ({ id, description, amount, occurred_on, type: "expense", is_transfer: false, installments, installment_no: 2 });
  const existing = [
    ex(1, "JIM.COM MARIA DE (6/12)", 400, "2026-12-27", 12),
    ex(2, "JIM.COM MARIA DE (5/10)", 180, "2026-12-27", 10),
    ex(3, "JIM.COM MARIA DE (2/8)", 166.13, "2026-12-27"),
    ex(4, "273 - LOJA-SC J (2/2)", 40, "2026-12-27", 2),
    ex(5, "FulanoTeste (10/10)", 298.95, "2026-12-27", 10),
    ex(6, "OUTRA LOJA", 50, "2026-12-27", 1), // compra comum: não é parcela
    ex(7, "JIM.COM MARIA DE (2/8)", 166.13, "2026-06-27"), // longe do fechamento
  ];
  assert.deepEqual([...findOldInstallmentDups(rows, existing, "2026-12-27")].sort(), ["a", "b", "c", "d", "e"]);
  // cada parcela gravada cobre uma linha só
  const twice = [...rows, { ...rows[0], id: "a2" }];
  assert.equal(findOldInstallmentDups(twice, existing, "2026-12-27").has("a2"), false);
});

test("gravação: com parcela vira installment; sem, compra na data de fechamento", () => {
  const [r] = markOldInstallments(classifyRows(fatura([t({ id: "a", date: "2026-07-07", description: "LOJA EXEMPLO", amount: -400 })]), ctx, [], cards), janela);
  assert.deepEqual(toPayloadRows([r], null).rows, [{ kind: "normal", description: "LOJA EXEMPLO (parcela)", amount: 400, type: "expense", date: "2026-12-27", categoryId: null, reviewed: false }]);
  const full = { ...r, parcel: { ...r.parcel, no: 6, total: 12 } };
  assert.deepEqual(toPayloadRows([full], null).rows, [{ kind: "installment", description: "LOJA EXEMPLO", amount: 400, date: "2026-07-07", categoryId: null, reviewed: false, no: 6, total: 12 }]);
  const msg = "Confira a parcela das compras antigas: preencha parcela e total, ou deixe os dois vazios.";
  assert.equal(toPayloadRows([{ ...r, parcel: { ...r.parcel, no: 6 } }], null).error, msg);
  assert.equal(toPayloadRows([{ ...r, parcel: { ...r.parcel, no: 13, total: 12 } }], null).error, msg);
  assert.equal(toPayloadRows([{ ...r, parcel: { ...r.parcel, no: 1, total: 1 } }], null).error, msg);
});

test("conferência da fatura conta a parcela antiga", () => {
  const [r] = markOldInstallments(classifyRows(fatura([t({ id: "a", date: "2026-07-07", description: "LOJA EXEMPLO", amount: -400 })]), ctx, [], cards), janela);
  assert.equal(invoiceEffect([r], janela), 400);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --import ./scripts/ts-hooks.mjs --test scripts/parcela-antiga.test.mjs`
Expected: FAIL (módulo `old-installment.ts` não existe).

- [ ] **Step 3: `src/lib/finance/old-installment.ts`**

```ts
import { shiftMonth } from "@/lib/dates";
import { cycleWindow, dueDate } from "./billing-cycle";
import { merchantKey } from "./merchant-key";
import type { ExistingTx } from "./import-plan";
import type { ImportRow } from "./import-rows";

const dayDiff = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
const firstWord = (d: string) => merchantKey(d).split(" ")[0] ?? "";

/**
 * Vencimento da fatura que contém a compra mais recente do bloco, pelo ciclo do cartão. Usado quando a leitura
 * não traz o vencimento (a fatura aberta do Bradesco não traz). Null sem ciclo ou sem datas.
 */
export function inferDueDate(closingDay: number | null, dueDay: number | null, dates: string[]): string | null {
  if (!closingDay || !dueDay || dates.length === 0) return null;
  const last = [...dates].sort()[dates.length - 1];
  const [y, m] = last.split("-").map(Number);
  for (let k = -1; k <= 2; k++) {
    const t = shiftMonth(y, m, k);
    const w = cycleWindow(closingDay, dueDay, t.year, t.month);
    if (w && last >= w.start && last <= w.end) return dueDate(dueDay, t.year, t.month);
  }
  return null;
}

/**
 * Parcela de compra antiga: gasto comum da fatura, sem número de parcela, com data antes do período da fatura
 * (a fatura aberta lista a parcela com a data da compra original). Idempotente: com outra janela, a linha que
 * deixou de ser antiga volta a ser compra comum; o que o usuário digitou em "parcela __ de __" fica.
 */
export function markOldInstallments(rows: ImportRow[], window: { start: string; end: string } | null): ImportRow[] {
  let changed = false;
  const out = rows.map((r): ImportRow => {
    const candidate = r.kind === "normal" || r.kind === "old_installment";
    const old = window !== null && candidate && r.type === "expense" && !r.installment && !r.pixCredit && r.date < window.start;
    if (old) {
      if (r.kind === "old_installment" && r.parcel?.closingDate === window.end) return r;
      changed = true;
      return { ...r, kind: "old_installment", parcel: { no: r.parcel?.no ?? null, total: r.parcel?.total ?? null, closingDate: window.end } };
    }
    if (r.kind === "old_installment") {
      changed = true;
      return { ...r, kind: "normal", parcel: null };
    }
    return r;
  });
  return changed ? out : rows;
}

/**
 * Parcelas antigas que já estão gravadas no cartão: parcela (`installments > 1`) da mesma loja (primeira palavra
 * de `merchantKey`), valor com até R$ 0,10 de diferença e data até 35 dias do fechamento desta fatura. Cada
 * parcela gravada cobre uma linha só, preferindo o valor mais próximo.
 */
export function findOldInstallmentDups(rows: ImportRow[], existing: ExistingTx[], expectedDate: string): Set<string> {
  const used = new Set<number>();
  const out = new Set<string>();
  for (const r of rows) {
    if (r.kind !== "old_installment") continue;
    const key = firstWord(r.description);
    if (!key) continue;
    const hit = existing
      .filter(
        (e) =>
          !used.has(e.id) &&
          e.type === "expense" &&
          !e.is_transfer &&
          e.installments > 1 &&
          e.description !== undefined &&
          firstWord(e.description) === key &&
          Math.abs(e.amount - r.amount) <= 0.1 + 1e-9 &&
          dayDiff(e.occurred_on, expectedDate) <= 35
      )
      .sort((a, b) => Math.abs(a.amount - r.amount) - Math.abs(b.amount - r.amount) || dayDiff(a.occurred_on, expectedDate) - dayDiff(b.occurred_on, expectedDate))[0];
    if (hit) {
      used.add(hit.id);
      out.add(r.id);
    }
  }
  return out;
}
```

- [ ] **Step 4: `import-rows.ts`**

No comentário do `RowKind`, acrescentar: `old_installment: parcela de compra antiga na fatura (data antes do período, sem número de parcela).` e trocar o tipo:

```ts
export type RowKind = "normal" | "installment" | "transfer" | "card_payment" | "invoice_payment" | "card_cash" | "card_expense" | "old_installment";
```

Em `ImportRow`, depois de `pixCredit`:

```ts
  /** parcela de compra antiga: o que o usuário digitou em "parcela __ de __" e o fechamento desta fatura */
  parcel: { no: number | null; total: number | null; closingDate: string } | null;
```

No `base` de `classifyRows`, depois de `pixCredit: false,`: `parcel: null,`.

`isPending`:

```ts
  return (r.kind === "normal" || r.kind === "installment" || r.kind === "card_expense" || r.kind === "old_installment") && !isConfident(r.source);
```

`dupCandidates`: o filtro vira `.filter((r) => r.kind !== "invoice_payment" && r.kind !== "old_installment")` (a parcela antiga é conferida por `findOldInstallmentDups`).

`toPayloadRows`, antes do ramo `transfer`:

```ts
    } else if (r.kind === "old_installment") {
      const p = r.parcel;
      if (!p) continue;
      if (p.no === null && p.total === null) {
        out.push({ kind: "normal", description: `${r.description} (parcela)`, amount: r.amount, type: "expense", date: p.closingDate, categoryId: r.categoryId, reviewed });
      } else if (p.no !== null && p.total !== null && p.total >= 2 && p.no >= 1 && p.no <= p.total) {
        out.push({ kind: "installment", description: r.description, amount: r.amount, date: r.date, categoryId: r.categoryId, reviewed, no: p.no, total: p.total });
      } else {
        return { rows: [], error: "Confira a parcela das compras antigas: preencha parcela e total, ou deixe os dois vazios." };
      }
```

- [ ] **Step 5: `reconcile.ts`** (`invoiceEffect`): a linha de janela vira

```ts
    if (!r.installment && r.kind !== "old_installment" && (r.date < window.start || r.date > window.end)) continue;
```

- [ ] **Step 6: Rodar os testes**

Run: `npm test` e `npx tsc --noEmit`
Expected: todos passam (os 80 de antes mais os 5 novos); tsc sem erro.

- [ ] **Step 7: Commit** `feat: regras da parcela de compra antiga na importação`

### Task 2: Janela Importar

**Files:**
- Modify: `src/components/finance/import-modal.tsx`

**Interfaces:**
- Consumes: `inferDueDate`, `markOldInstallments`, `findOldInstallmentDups`, `invoiceWindowFor` (de `@/lib/finance/reconcile`), `ImportRow.parcel`.

- [ ] **Step 1: Vencimento deduzido ao abrir o bloco.** Em `openBlock`, no lugar de `setSt(statement); setRows(classifyRows(statement, ...))`:

```ts
      // fatura sem vencimento na leitura: deduz pelo ciclo do cartão pré-selecionado (do print, se o cartão não tem)
      let eff = statement;
      if (statement.kind === "cartao" && !statement.dueDate) {
        const card = cards.find((c) => c.id === defaultCardId(statement, cards, banks));
        const closing = card?.closing_day ?? statement.cycle?.closingDay ?? null;
        const due = card?.due_day ?? statement.cycle?.dueDay ?? null;
        const inferred = inferDueDate(closing, due, statement.txs.map((t) => t.date));
        if (inferred) eff = { ...statement, dueDate: inferred };
      }
      setSt(eff);
      setRows(classifyRows(eff, ctx, banks, cards));
```

e `defaultCardId(statement, ...)` logo abaixo continua igual.

- [ ] **Step 2: Janela da fatura e marcação.** Depois do efeito "Sugestão de ciclo", acrescentar:

```ts
  // Período da fatura do cartão escolhido (com o ciclo do print, se marcado): define a parcela de compra antiga.
  const invoiceWindow = useMemo(() => {
    if (!st || st.kind !== "cartao" || !st.dueDate || cardId === null) return null;
    const card = cards.find((c) => c.id === cardId);
    const closing = cycle?.checked ? cycle.closingDay : card?.closing_day ?? null;
    const due = cycle?.checked ? cycle.dueDay : card?.due_day ?? null;
    return invoiceWindowFor(closing, due, st.dueDate);
  }, [st, cardId, cards, cycle]);
  useEffect(() => {
    setRows((prev) => markOldInstallments(prev, invoiceWindow));
  }, [invoiceWindow]);
```

- [ ] **Step 3: "Já existe" no efeito de duplicados.** Logo depois de `const dup = findDuplicateIds(dupCandidates(prev, plan), existing);`:

```ts
          const closingDate = prev.find((r) => r.kind === "old_installment")?.parcel?.closingDate;
          if (st.kind === "cartao" && closingDate) for (const id of findOldInstallmentDups(prev, existing, closingDate)) dup.add(id);
```

- [ ] **Step 4: Selo.** Em `badges`, depois da linha `if (r.installment) ...`:

```ts
  if (r.kind === "old_installment") out.push({ label: "Parcela de compra antiga", tone: "warn" });
```

- [ ] **Step 5: Categoria e campos.** A condição do `CategorySelect` ganha `|| r.kind === "old_installment"`. Logo depois do `CategorySelect`, acrescentar:

```tsx
                    {r.kind === "old_installment" && r.parcel && (
                      <div className="mt-2 flex items-center gap-2 text-xs text-white/60">
                        <span>Parcela</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={99}
                          aria-label={`Número da parcela de ${r.description}`}
                          value={r.parcel.no ?? ""}
                          disabled={r.skip}
                          onChange={(e) => update(r.id, { parcel: { ...r.parcel!, no: e.target.value === "" ? null : Number(e.target.value) } })}
                          className="num h-8 w-14 rounded-lg border border-white/15 bg-white/[0.06] px-2 text-center text-sm text-white outline-none focus:border-white/40 disabled:opacity-50"
                        />
                        <span>de</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={2}
                          max={99}
                          aria-label={`Total de parcelas de ${r.description}`}
                          value={r.parcel.total ?? ""}
                          disabled={r.skip}
                          onChange={(e) => update(r.id, { parcel: { ...r.parcel!, total: e.target.value === "" ? null : Number(e.target.value) } })}
                          className="num h-8 w-14 rounded-lg border border-white/15 bg-white/[0.06] px-2 text-center text-sm text-white outline-none focus:border-white/40 disabled:opacity-50"
                        />
                      </div>
                    )}
```

- [ ] **Step 6: Imports.** `inferDueDate, markOldInstallments, findOldInstallmentDups` de `@/lib/finance/old-installment`; `invoiceWindowFor` entra no import de `@/lib/finance/reconcile`. `dueDate: st.dueDate` no `importStatement` já leva o vencimento deduzido.

- [ ] **Step 7: Verificar.** `npx tsc --noEmit`, `npm test`, `rg "—|–" src`. No app (aba seed, Finanças, Importar, "Colar leitura do Claude"), leitura inventada de `bradesco-cartao` sem `fatura`, com uma linha antiga que case com uma parcela gravada e outra que não case: conferir "Já existe", o selo, os campos e 375px. Não importar.

- [ ] **Step 8: Commit** `feat: revisão reconhece a parcela de compra antiga da fatura`

### Task 3: Registro

- [ ] `npm run build`; HANDOFF (nova seção 3.39 com o que mudou, arquivos, testes, branch) e nota `D:\SegundoCerebro\Projetos\Zênite.md` (linha datada 15/12/2026).
- [ ] Commit `docs: parcela de compra antiga no HANDOFF`; pedir o OK para mesclar.
