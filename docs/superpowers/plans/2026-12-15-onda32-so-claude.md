# Onda 32: só o Claude, Pix no crédito no cartão e conferência (plano)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pix no crédito vira um gasto só no cartão, o pagamento de fatura escolhe o cartão do banco sozinho, a revisão confere fatura e saldo com o banco, e o `/importar-prints` lê gravação de tela.

**Architecture:** As regras ficam em `import-rows.ts` (classificação) e num módulo puro novo `reconcile.ts` (conferência). O servidor ganha o tipo de linha `card_expense` e a ação `loadReconcile`. A janela Importar usa as duas coisas. O formato da leitura do Claude não muda.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, zod, Supabase. Testes com `node --test` (`npm test`).

## Global Constraints
- Nunca usar travessão `—` nem `–` em texto visível; rodar `rg "—|–" src docs/importacao .claude/skills` antes de fechar.
- Spec: `docs/superpowers/specs/2026-12-15-onda32-so-claude-design.md`.
- Dados reais: nada de prints, nomes ou valores reais em testes ou no repositório. Conferência manual com dados reais só até a revisão, nunca clicar em Importar.
- Commits: `git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -q -m "<msg>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`; ledger em `.superpowers/sdd/progress.md` a cada task.
- Textos da conferência (exatos):
  - Fatura confere: `Fatura confere: {total}`
  - Fatura falta: `Fatura no {banco}: {total}. No Zênite depois de importar: {zenite}. Faltam {diff}: mande os prints que faltam.`
  - Fatura sobra: `Fatura no {banco}: {total}. No Zênite depois de importar: {zenite}. Sobram {diff}: confira se algo entrou em dobro.`
  - Saldo confere: `Saldo confere: {saldo} em {dd/mm}`
  - Saldo diferente: `Saldo no {banco} em {dd/mm}: {saldo}. No Zênite depois de importar: {zenite}. Diferença de {diff}: confira se faltou algum lançamento.`
- Erro de cartão do `card_expense`: `Escolha o cartão do Pix no crédito.`

---

### Task 1: Regras do Pix no crédito e do pagamento de fatura

**Files:**
- Modify: `src/lib/finance/import-rows.ts`
- Modify: `src/lib/validation/finance.ts:105-127`
- Modify: `scripts/claude-rules.test.mjs` (teste "Pix no crédito na fatura")
- Create: `scripts/onda32-rules.test.mjs`

**Interfaces:**
- Produces: `RowKind` ganha `"card_expense"`; `ImportRow.pixCredit: boolean`; `cardSideCandidates(rows: ImportRow[]): DupCandidate[]` (linhas de um extrato de conta que vão para o cartão, comparadas como gasto comum); `ImportRowInput` ganha `{ kind: "card_expense", description, amount, date, categoryId, reviewed, cardId }`.

- [ ] **Step 1: testes que falham** (`scripts/onda32-rules.test.mjs`)

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/onda32-rules.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyRows, cardSideCandidates, isPending, toPayloadRows } from "../src/lib/finance/import-rows.ts";
import { findDuplicateIds } from "../src/lib/finance/import-plan.ts";
import { importRowInput } from "../src/lib/validation/finance.ts";

const ctx = { rules: [], history: {}, categories: [{ id: 4, name: "Lazer", kind: "expense" }] };
const banks = [{ id: 1, name: "Inter" }, { id: 2, name: "Bradesco" }];
const cards = [{ id: 10, name: "Cartão Inter", bank_id: 1, last4: null }, { id: 11, name: "Cartão Bradesco", bank_id: 2, last4: "1234" }];
const conta = (txs) => ({ layout: "inter-conta", kind: "conta", bank: "Inter", holder: "MARIA TESTE", cardLast4: [], dueDate: null, total: null, txs });
const t = (o) => ({ installment: null, ...o });
const credito = (id, date) => t({ id, date, description: "Crédito liberado Pix No Crédito", amount: 50, cardCash: true });

test("Pix no crédito com Pix de saída no mesmo dia: um gasto só, no cartão", () => {
  const rows = classifyRows(conta([t({ id: "a", date: "2026-12-13", description: "Pix enviado Joao Teste", amount: -50 }), credito("b", "2026-12-13")]), ctx, banks, cards);
  assert.equal(rows.length, 1);
  const [r] = rows;
  assert.equal(r.id, "a");
  assert.equal(r.kind, "card_expense");
  assert.equal(r.cardId, 10);
  assert.equal(r.pixCredit, true);
  assert.equal(r.type, "expense");
  assert.equal(isPending(r), true);
  assert.deepEqual(toPayloadRows([r], null).rows, [{ kind: "card_expense", description: "Pix enviado Joao Teste", amount: 50, date: "2026-12-13", categoryId: null, reviewed: false, cardId: 10 }]);
  assert.equal(toPayloadRows([{ ...r, cardId: null }], null).error, "Escolha o cartão do Pix no crédito.");
});

test("Pix de saída no dia seguinte também forma o par", () => {
  const rows = classifyRows(conta([credito("b", "2026-12-13"), t({ id: "a", date: "2026-12-14", description: "Pix enviado Joao Teste", amount: -50 })]), ctx, banks, cards);
  assert.deepEqual(rows.map((r) => [r.id, r.kind]), [["a", "card_expense"]]);
});

test("sem saída de mesmo valor: continua transferência do cartão para a conta", () => {
  const rows = classifyRows(conta([credito("b", "2026-12-13"), t({ id: "a", date: "2026-12-13", description: "Pix enviado Joao Teste", amount: -40 })]), ctx, banks, cards);
  assert.deepEqual(rows.map((r) => [r.id, r.kind]), [["b", "card_cash"], ["a", "normal"]]);
});

test("duas saídas de mesmo valor: só uma vai para o cartão", () => {
  const rows = classifyRows(
    conta([credito("b", "2026-12-13"), t({ id: "a", date: "2026-12-13", description: "Pix enviado Joao Teste", amount: -50 }), t({ id: "c", date: "2026-12-13", description: "Pix enviado Ana Teste", amount: -50 })]),
    ctx, banks, cards
  );
  assert.deepEqual(rows.map((r) => [r.id, r.kind]), [["a", "card_expense"], ["c", "normal"]]);
});

test("pagamento de fatura não forma par com o Pix no crédito", () => {
  const rows = classifyRows(conta([credito("b", "2026-12-13"), t({ id: "a", date: "2026-12-13", description: "Pagamento efetuado Pagamento Fatura - MARIA TESTE", amount: -50 })]), ctx, banks, cards);
  assert.deepEqual(rows.map((r) => [r.id, r.kind]), [["b", "card_cash"], ["a", "card_payment"]]);
});

test("Pix no crédito na fatura: gasto comum no cartão, com o selo", () => {
  const st = { layout: "inter-cartao", kind: "cartao", bank: "Inter", holder: null, cardLast4: [], dueDate: "2027-01-12", total: null, txs: [t({ id: "a", date: "2026-12-13", description: "PIX CREDITO", amount: -50, cardCash: true })] };
  const [r] = classifyRows(st, ctx, banks, cards);
  assert.equal(r.kind, "normal");
  assert.equal(r.type, "expense");
  assert.equal(r.pixCredit, true);
  assert.equal(isPending(r), true);
});

test("pagamento de fatura escolhe o cartão do banco do extrato", () => {
  const [r] = classifyRows(conta([t({ id: "a", date: "2026-12-12", description: "Pagamento efetuado Pagamento Fatura - MARIA TESTE", amount: -262.64 })]), ctx, banks, cards);
  assert.equal(r.kind, "card_payment");
  assert.equal(r.cardId, 10);
  const semBanco = classifyRows({ ...conta([t({ id: "a", date: "2026-12-12", description: "Pagamento Fatura", amount: -10 })]), bank: null }, ctx, banks, [cards[0]]);
  assert.equal(semBanco[0].cardId, null, "extrato sem banco não chuta o cartão");
});

test("cardSideCandidates: o que vai para o cartão é conferido como gasto comum", () => {
  const rows = classifyRows(conta([t({ id: "a", date: "2026-12-13", description: "Pix enviado Joao Teste", amount: -50 }), credito("b", "2026-12-13"), credito("c", "2026-12-20")]), ctx, banks, cards);
  const cand = cardSideCandidates(rows);
  assert.deepEqual(cand.map((c) => [c.id, c.type, c.transfer]), [["a", "expense", false], ["c", "expense", false]]);
  const existing = [{ id: 9, amount: 50, type: "expense", occurred_on: "2026-12-13", is_transfer: false, installments: 1, installment_no: 1 }];
  assert.deepEqual([...findDuplicateIds(cand, existing)], ["a"]);
});

test("validação: card_expense exige cartão", () => {
  const ok = { kind: "card_expense", description: "Pix enviado Joao Teste", amount: 50, date: "2026-12-13", categoryId: null, reviewed: false, cardId: 10 };
  assert.equal(importRowInput.safeParse(ok).success, true);
  assert.equal(importRowInput.safeParse({ ...ok, cardId: null }).success, false);
});
```

- [ ] **Step 2: ajustar o teste antigo da fatura** em `scripts/claude-rules.test.mjs`, trocando o teste "Pix no crédito na fatura: card_cash apontando para a conta do banco" por:

```js
test("Pix no crédito na fatura: gasto comum no cartão (Onda 32)", () => {
  const [r] = classifyRows(st("cartao", [t({ id: "a", date: "2026-12-13", description: "PIX CREDITO", amount: -50, cardCash: true })]), ctx, banks, cards);
  assert.equal(r.kind, "normal");
  assert.equal(r.pixCredit, true);
  assert.deepEqual(toPayloadRows([r], null).rows, [{ kind: "normal", description: "PIX CREDITO", amount: 50, type: "expense", date: "2026-12-13", categoryId: null, reviewed: false }]);
});
```

- [ ] **Step 3: rodar e ver falhar:** `node --import ./scripts/ts-hooks.mjs --test scripts/onda32-rules.test.mjs scripts/claude-rules.test.mjs` (esperado: FAIL, `cardSideCandidates` não existe).

- [ ] **Step 4: implementar em `import-rows.ts`**
  - Import: `import { addDaysISO } from "@/lib/dates";`
  - Comentário do `RowKind` ganha: `card_expense: gasto da conta pago com o Pix no crédito (vai para a fatura do cartão)`. Tipo:
    `export type RowKind = "normal" | "installment" | "transfer" | "card_payment" | "invoice_payment" | "card_cash" | "card_expense";`
  - `ImportRow` ganha, depois de `nearDup`:
    ```ts
    /** veio do Pix no crédito (selo na revisão) */
    pixCredit: boolean;
    ```
    e o comentário de `cardId` passa a `/** cartão do pagamento de fatura, do Pix no crédito ou do gasto que vai para o cartão */`.
  - Em `classifyRows`, `base` ganha `pixCredit: false`. O mapeamento atual vira `const rows = st.txs.map(...)` e a função termina com `return st.kind === "conta" ? pairPixCredit(rows) : rows;`.
  - Ramo `t.cardCash` passa a:
    ```ts
    if (t.cardCash) {
      // na fatura é o gasto em si (o Pix pago com o crédito); na conta, o crédito liberado (par resolvido em pairPixCredit)
      if (st.kind === "cartao") return { ...base, type: "expense" as Kind, kind: "normal" as RowKind, pixCredit: true, ...withBankCategory(suggestCategory(t.description, "expense", ctx), t.bankCategory, ctx) };
      return { ...base, type: "income" as Kind, kind: "card_cash" as RowKind, cardId: defaultCardId(st, cards, banks) };
    }
    ```
  - Pagamento de fatura (ramo `type === "expense"` da conta):
    ```ts
    if (type === "expense") {
      const boletoCard = cardForBoleto(t.description, cards, banks);
      if (boletoCard !== null) return { ...base, kind: "card_payment", cardId: boletoCard };
      // "Pagamento Fatura" no extrato de um banco conhecido paga o cartão desse banco, quando é o único dele
      if (isCardPaymentText(t.description)) return { ...base, kind: "card_payment", cardId: st.bank ? defaultCardId(st, cards, banks) : null };
    }
    ```
  - Função nova, antes de `classifyRows`:
    ```ts
    /**
     * Pix no crédito no extrato da conta: o crédito liberado e a saída de mesmo valor (no mesmo dia ou no seguinte)
     * viram um gasto só, no cartão. A conta não muda (entrou e saiu o mesmo valor). Sem saída que case, o crédito
     * liberado fica como transferência do cartão para a conta.
     */
    function pairPixCredit(rows: ImportRow[]): ImportRow[] {
      const used = new Set<string>();
      const absorbed = new Set<string>();
      const out = rows.map((r) => ({ ...r }));
      for (const c of out) {
        if (c.kind !== "card_cash" || c.type !== "income") continue;
        const next = addDaysISO(c.date, 1);
        const hit = out.find(
          (r) => r.kind === "normal" && r.type === "expense" && !used.has(r.id) && Math.round(r.amount * 100) === Math.round(c.amount * 100) && (r.date === c.date || r.date === next)
        );
        if (!hit) continue;
        used.add(hit.id);
        absorbed.add(c.id);
        hit.kind = "card_expense";
        hit.cardId = c.cardId;
        hit.pixCredit = true;
      }
      return out.filter((r) => !absorbed.has(r.id));
    }
    ```
  - `isPending`: `return (r.kind === "normal" || r.kind === "installment" || r.kind === "card_expense") && !isConfident(r.source);`
  - Função nova, depois de `dupCandidates`:
    ```ts
    /** Linhas de um extrato de conta que gravam no cartão, comparadas com o que já está no cartão como gasto comum. */
    export function cardSideCandidates(rows: ImportRow[]): DupCandidate[] {
      return rows
        .filter((r) => r.kind === "card_expense" || (r.kind === "card_cash" && r.type === "income"))
        .map((r) => ({ id: r.id, amount: r.amount, type: "expense" as const, date: r.date, installment: null, transfer: false, expectedDate: null }));
    }
    ```
  - `toPayloadRows`: novo ramo antes do `card_cash`, e o ramo `card_cash` fica só com a entrada (a saída deixou de existir na revisão):
    ```ts
    } else if (r.kind === "card_expense") {
      if (r.cardId === null) return { rows: [], error: "Escolha o cartão do Pix no crédito." };
      out.push({ kind: "card_expense", description: r.description, amount: r.amount, date: r.date, categoryId: r.categoryId, reviewed, cardId: r.cardId });
    } else if (r.kind === "card_cash") {
      if (r.cardId === null) return { rows: [], error: "Escolha o cartão dos Pix no crédito." };
      out.push({ kind: "card_cash", amount: r.amount, date: r.date, cardId: r.cardId, bankId: null });
    }
    ```
  - Conferir o tipo `DupCandidate` em `import-plan.ts` (campos `id, amount, type, date, installment, transfer, expectedDate`) e ajustar o objeto se o nome de algum campo for outro.

- [ ] **Step 5: validação** (`src/lib/validation/finance.ts`), nova opção no `discriminatedUnion`, depois de `card_cash`:
```ts
  z.object({ kind: z.literal("card_expense"), description: importDesc, amount: importMoney, date: importDate, categoryId: importCat, reviewed: z.boolean(), cardId: importId }),
```

- [ ] **Step 6: `npm test`** (esperado: tudo passa) e `npx tsc --noEmit` (o `import-modal.tsx` e o `import.ts` podem acusar `card_expense` não tratado; se acusar, seguem nas Tasks 3 e 4, e o commit desta task vai mesmo assim só se o tsc passar; caso contrário, juntar o mínimo no `import.ts` da Task 3 antes de commitar).

- [ ] **Step 7: commit** `feat: Pix no crédito vira um gasto só no cartão e pagamento de fatura acha o cartão`

### Task 2: Conferência (módulo puro)

**Files:**
- Create: `src/lib/finance/reconcile.ts`
- Create: `scripts/reconcile.test.mjs`

**Interfaces:**
- Consumes: `ImportRow` (Task 1), `cycleWindow` de `./billing-cycle`.
- Produces:
  - `type Reconcile = { status: "ok" | "missing" | "extra"; bank: number; zenite: number; diff: number }` (`diff = |bank - zenite|`, `missing` quando o banco tem mais que o Zênite)
  - `compareReconcile(bank: number, zenite: number): Reconcile`
  - `invoiceWindowFor(closingDay: number | null, dueDay: number | null, dueDate: string): { start: string; end: string } | null`
  - `invoiceEffect(rows: ImportRow[], window: { start: string; end: string }): number`
  - `balanceEffect(rows: ImportRow[], date: string): number`
  - `latestBalance(balances: { date: string; balance: number }[] | undefined): { date: string; balance: number } | null`

- [ ] **Step 1: teste que falha** (`scripts/reconcile.test.mjs`)

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/reconcile.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { balanceEffect, compareReconcile, invoiceEffect, invoiceWindowFor, latestBalance } from "../src/lib/finance/reconcile.ts";

const row = (o) => ({ id: o.id ?? "x", date: "2026-12-13", description: "X", amount: 10, type: "expense", kind: "normal", installment: null, categoryId: null, source: "none", otherBankId: null, cardId: null, skip: false, duplicate: false, pending: false, nearDup: null, pixCredit: false, ...o });

test("compareReconcile: confere até 1 centavo, falta e sobra", () => {
  assert.deepEqual(compareReconcile(15.51, 15.51), { status: "ok", bank: 15.51, zenite: 15.51, diff: 0 });
  assert.equal(compareReconcile(15.51, 15.5).status, "ok");
  assert.deepEqual(compareReconcile(844.86, 138.07), { status: "missing", bank: 844.86, zenite: 138.07, diff: 706.79 });
  assert.deepEqual(compareReconcile(100, 130), { status: "extra", bank: 100, zenite: 130, diff: 30 });
});

test("invoiceWindowFor: fecha 5 e vence 12", () => {
  assert.deepEqual(invoiceWindowFor(5, 12, "2027-01-12"), { start: "2026-12-06", end: "2027-01-05" });
  assert.equal(invoiceWindowFor(null, 12, "2027-01-12"), null);
});

test("invoiceEffect: compras na janela somam, crédito abate, desmarcadas e pagamento anterior ficam de fora", () => {
  const w = { start: "2026-12-06", end: "2027-01-05" };
  const rows = [
    row({ id: "a", amount: 60.99 }),
    row({ id: "b", amount: 9.43, skip: true }),
    row({ id: "c", amount: 5, type: "income" }),
    row({ id: "d", amount: 100, date: "2026-12-01" }),
    row({ id: "e", amount: 30, date: "2026-11-05", kind: "installment", installment: { no: 2, total: 6 } }),
    row({ id: "f", amount: 500, type: "income", kind: "invoice_payment", skip: true }),
  ];
  assert.equal(invoiceEffect(rows, w), 85.99);
});

test("balanceEffect: até o dia, o que vai para o cartão não mexe na conta", () => {
  const rows = [
    row({ id: "a", amount: 200, type: "income", date: "2026-12-12" }),
    row({ id: "b", amount: 262.64, kind: "card_payment", date: "2026-12-12" }),
    row({ id: "c", amount: 50, kind: "card_expense", date: "2026-12-13" }),
    row({ id: "d", amount: 25, date: "2026-12-14" }),
    row({ id: "e", amount: 7, date: "2026-12-13", skip: true }),
  ];
  assert.equal(balanceEffect(rows, "2026-12-13"), -62.64);
});

test("latestBalance: o saldo do dia mais recente", () => {
  assert.deepEqual(latestBalance([{ date: "2026-12-12", balance: 15.51 }, { date: "2026-12-13", balance: 20 }]), { date: "2026-12-13", balance: 20 });
  assert.equal(latestBalance([]), null);
  assert.equal(latestBalance(undefined), null);
});
```

- [ ] **Step 2:** `node --import ./scripts/ts-hooks.mjs --test scripts/reconcile.test.mjs` (esperado: FAIL, módulo não existe).

- [ ] **Step 3: implementar** `src/lib/finance/reconcile.ts`:

```ts
import { cycleWindow } from "./billing-cycle";
import type { ImportRow } from "./import-rows";

/**
 * Conferência da importação: o valor que o banco mostra no print (total da fatura ou saldo do dia) contra o que o
 * Zênite terá depois de importar (o que já está gravado mais as linhas marcadas). No dia a dia os prints mostram só
 * o que é novo, por isso a comparação é com o Zênite inteiro e não só com as linhas lidas.
 */
export type Reconcile = { status: "ok" | "missing" | "extra"; bank: number; zenite: number; diff: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Diferença de até 1 centavo confere. `missing`: o banco tem mais do que o Zênite. */
export function compareReconcile(bank: number, zenite: number): Reconcile {
  const d = round2(bank - zenite);
  return { status: Math.abs(d) <= 0.01 ? "ok" : d > 0 ? "missing" : "extra", bank, zenite, diff: Math.abs(d) <= 0.01 ? 0 : Math.abs(d) };
}

/** Janela de compras da fatura que vence em `dueDate`. Null sem os dois dias do ciclo. */
export function invoiceWindowFor(closingDay: number | null, dueDay: number | null, dueDate: string): { start: string; end: string } | null {
  const [y, m] = dueDate.split("-").map(Number);
  return cycleWindow(closingDay, dueDay, y, m);
}

/** O que as linhas marcadas somam na fatura: compra soma, crédito abate. A parcela lida cai na fatura do print. */
export function invoiceEffect(rows: ImportRow[], window: { start: string; end: string }): number {
  let s = 0;
  for (const r of rows) {
    if (r.skip || r.kind === "invoice_payment") continue;
    if (!r.installment && (r.date < window.start || r.date > window.end)) continue;
    s += r.type === "expense" ? r.amount : -r.amount;
  }
  return round2(s);
}

/** Quanto as linhas marcadas mudam o saldo da conta até o fim de `date`. O que vai para o cartão não mexe na conta. */
export function balanceEffect(rows: ImportRow[], date: string): number {
  let s = 0;
  for (const r of rows) {
    if (r.skip || r.date > date || r.kind === "card_expense") continue;
    s += r.type === "income" ? r.amount : -r.amount;
  }
  return round2(s);
}

/** Saldo do dia mais recente lido no print. */
export function latestBalance(balances: { date: string; balance: number }[] | undefined): { date: string; balance: number } | null {
  if (!balances || balances.length === 0) return null;
  return [...balances].sort((a, b) => b.date.localeCompare(a.date))[0];
}
```

- [ ] **Step 4:** `npm test` (esperado: tudo passa); `npx tsc --noEmit`.
- [ ] **Step 5: commit** `feat: conferência de fatura e saldo na importação (cálculo)`

### Task 3: Servidor (`card_expense` e `loadReconcile`)

**Files:**
- Modify: `src/lib/actions/import.ts`
- Modify: `src/lib/validation/finance.ts` (novo `reconcileInput`)

**Interfaces:**
- Consumes: `ImportRowInput` com `card_expense` (Task 1); `invoiceWindowFor` (Task 2).
- Produces: `loadReconcile(raw: unknown): Promise<number | null>` com entrada `{ kind: "card", cardId, closingDay, dueDay, dueDate } | { kind: "bank", bankId, date }`; devolve o total da fatura daquele vencimento no Zênite, ou o saldo da conta no fim do dia; null quando o cartão não tem ciclo.

- [ ] **Step 1: validação** (`src/lib/validation/finance.ts`, depois de `importRangeInput`):
```ts
/** Conferência da importação: fatura de um vencimento ou saldo da conta num dia. */
export const reconcileInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("card"), cardId: importId, closingDay: z.number().int().min(1).max(31), dueDay: z.number().int().min(1).max(31), dueDate: importDate }),
  z.object({ kind: z.literal("bank"), bankId: importId, date: importDate }),
]);
```

- [ ] **Step 2: `importStatement`**, novo ramo antes de `card_cash` (o `else` final continua sendo o `card_payment`):
```ts
    } else if (r.kind === "card_expense") {
      // gasto da conta pago com o Pix no crédito: entra na fatura do cartão, não mexe na conta
      if (!cardIds.has(r.cardId)) throw new Error("Cartão não encontrado.");
      checkCat(r.categoryId, "expense");
      inserts.push({ ...blank, description: r.description, amount: r.amount, type: "expense", category_id: r.categoryId, occurred_on: r.date, reviewed: r.reviewed, bank_id: null, card_id: r.cardId });
      result.imported += 1;
      if (!r.reviewed) result.pending += 1;
```
  E o comentário do topo da função ganha a linha: ` *  • card_expense: gasto pago com o Pix no crédito, gravado no cartão (bank_id nulo).`

- [ ] **Step 3: `loadReconcile`** (depois de `findImportDuplicates`; imports: `reconcileInput` de `@/lib/validation/finance`, `invoiceWindowFor` de `@/lib/finance/reconcile`):
```ts
/** Total da fatura de um vencimento, ou saldo da conta no fim de um dia, como estão gravados no Zênite. */
export async function loadReconcile(raw: unknown): Promise<number | null> {
  const input = reconcileInput.parse(raw);
  const { supabase } = await requireUser();
  const sum = (rows: { amount: unknown; type: unknown }[], sign: (type: string) => number) =>
    Math.round(rows.reduce((s, r) => s + sign(String(r.type)) * (Number(r.amount) || 0), 0) * 100) / 100;
  if (input.kind === "card") {
    const w = invoiceWindowFor(input.closingDay, input.dueDay, input.dueDate);
    if (!w) return null;
    const { data, error } = await supabase
      .from("transactions")
      .select("amount,type")
      .eq("card_id", input.cardId)
      .eq("is_card_payment", false)
      .gte("occurred_on", w.start)
      .lte("occurred_on", w.end);
    if (error) throw new Error(error.message);
    // compra soma, crédito (estorno) abate
    return sum(data ?? [], (type) => (type === "income" ? -1 : 1));
  }
  const [bankRes, txRes] = await Promise.all([
    supabase.from("banks").select("opening_balance").eq("id", input.bankId).single(),
    supabase.from("transactions").select("amount,type").eq("bank_id", input.bankId).lte("occurred_on", input.date),
  ]);
  if (bankRes.error || !bankRes.data) throw new Error("Conta não encontrada.");
  if (txRes.error) throw new Error(txRes.error.message);
  const opening = Number(bankRes.data.opening_balance) || 0;
  return Math.round((opening + sum(txRes.data ?? [], (type) => (type === "income" ? 1 : -1))) * 100) / 100;
}
```
- [ ] **Step 4:** `npx tsc --noEmit`, `npm test`.
- [ ] **Step 5: commit** `feat: servidor grava o gasto do Pix no crédito no cartão e devolve a conferência`

### Task 4: Janela Importar

**Files:**
- Modify: `src/components/finance/import-modal.tsx`

**Interfaces:**
- Consumes: `cardSideCandidates`, `ImportRow.pixCredit`, `card_expense` (Task 1); `compareReconcile`, `invoiceWindowFor`, `invoiceEffect`, `balanceEffect`, `latestBalance`, `Reconcile` (Task 2); `loadReconcile` (Task 3).

- [ ] **Step 1: selos.** Em `badges`, logo depois da linha do `nearDup`: `if (r.pixCredit) out.push({ label: "Pix no crédito", tone: "info" });` (a linha `card_cash` continua com o seu retorno próprio).

- [ ] **Step 2: linha `card_expense`.** Na coluna da direita, a condição do `CategorySelect` passa a `(r.kind === "normal" || r.kind === "installment" || r.kind === "card_expense")`, e logo abaixo:
```tsx
{r.kind === "card_expense" && (
  <SelectMenu
    value={r.cardId === null ? "" : String(r.cardId)}
    disabled={r.skip}
    placeholder="Em qual cartão?"
    className="mt-2"
    onChange={(v) => update(r.id, { cardId: v === "" ? null : Number(v) })}
    options={cards.map((c) => ({ value: String(c.id), label: `No ${cardLabel(c.name)}`, icon: "credit-card" }))}
  />
)}
```
  Remover o bloco `{r.kind === "card_cash" && r.type === "expense" && (...)}` ("Para qual conta?"), que não acontece mais. Se `SelectMenu` não aceitar `className`, envolver num `<div className="mt-2">`.

- [ ] **Step 3: duplicados do lado do cartão.** No efeito de duplicados, quando `st.kind !== "cartao"`, além da busca atual, para cada `cardId` distinto das linhas de `cardSideCandidates(prev)` buscar `findImportDuplicates({ bankId: null, cardId, from, to })` e marcar `duplicate` (e `skip`) nas linhas cujo id sair de `findDuplicateIds(candidatosDaqueleCartão, existentesDoCartão)`. As duas buscas correm juntas (`Promise.all`); falha em qualquer uma deixa `dupState` em `"failed"`, como hoje. O cartão de cada linha entra nas dependências do efeito por uma chave estável: `const cardSideKey = rows.filter((r) => r.kind === "card_expense" || r.kind === "card_cash").map((r) => \`${r.id}:${r.cardId}\`).join(",");` (o efeito usa `cardSideKey` nas dependências em vez de `rows`).

- [ ] **Step 4: conferência.** Trocar o `mismatch` e o aviso amarelo "A soma lida..." por:
```tsx
const [recon, setRecon] = useState<{ zenite: number | null; for: string } | null>(null);
// referência do print e chave do que buscar no servidor
const reconRef = useMemo(() => {
  if (!st) return null;
  if (st.kind === "cartao") {
    const card = cards.find((c) => c.id === cardId);
    const closing = st.cycle?.closingDay ?? card?.closing_day ?? null;
    const due = st.cycle?.dueDay ?? card?.due_day ?? null;
    if (st.total === null || !st.dueDate || cardId === null || !closing || !due) return null;
    return { key: `card:${cardId}:${closing}:${due}:${st.dueDate}`, input: { kind: "card" as const, cardId, closingDay: closing, dueDay: due, dueDate: st.dueDate }, bank: st.total, window: invoiceWindowFor(closing, due, st.dueDate) };
  }
  const last = latestBalance(st.balances);
  if (!last || bankId === null) return null;
  return { key: `bank:${bankId}:${last.date}`, input: { kind: "bank" as const, bankId, date: last.date }, bank: last.balance, date: last.date };
}, [st, cards, cardId, bankId]);

useEffect(() => {
  if (!reconRef) return setRecon(null);
  let alive = true;
  loadReconcile(reconRef.input)
    .then((z) => alive && setRecon({ zenite: z, for: reconRef.key }))
    .catch(() => alive && setRecon(null));
  return () => { alive = false; };
  // dupTick: depois de importar (ou de erro), o servidor mudou
}, [reconRef?.key, dupTick]);

const reconcile = useMemo(() => {
  if (!reconRef || !recon || recon.for !== reconRef.key || recon.zenite === null) return null;
  const effect = "window" in reconRef && reconRef.window ? invoiceEffect(rows, reconRef.window) : "date" in reconRef && reconRef.date ? balanceEffect(rows, reconRef.date) : 0;
  return compareReconcile(reconRef.bank, Math.round((recon.zenite + effect) * 100) / 100);
}, [reconRef, recon, rows]);
```
  E no lugar do aviso antigo (logo depois do `summary`):
```tsx
{reconcile && reconRef && (
  <div
    className={cn(
      "flex items-start gap-2 rounded-xl border px-4 py-3 text-sm",
      reconcile.status === "ok" ? "border-emerald-300/30 bg-emerald-400/10 text-emerald-100" : "border-amber-300/30 bg-amber-400/10 text-amber-100"
    )}
  >
    {reconcile.status === "ok" ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
    <span>{reconcileText(reconcile, st, reconRef)}</span>
  </div>
)}
```
  Com a função de módulo (fora do componente; `bankName` = `st.bank ?? "banco"`):
```ts
function reconcileText(r: Reconcile, st: ParsedStatement, ref: { date?: string }): string {
  const bank = st.bank ?? "banco";
  if (st.kind === "cartao") {
    if (r.status === "ok") return `Fatura confere: ${formatBRL(r.bank)}`;
    const head = `Fatura no ${bank}: ${formatBRL(r.bank)}. No Zênite depois de importar: ${formatBRL(r.zenite)}.`;
    return r.status === "missing" ? `${head} Faltam ${formatBRL(r.diff)}: mande os prints que faltam.` : `${head} Sobram ${formatBRL(r.diff)}: confira se algo entrou em dobro.`;
  }
  const day = ref.date ? formatDateBR(ref.date).slice(0, 5) : "";
  if (r.status === "ok") return `Saldo confere: ${formatBRL(r.bank)} em ${day}`;
  return `Saldo no ${bank} em ${day}: ${formatBRL(r.bank)}. No Zênite depois de importar: ${formatBRL(r.zenite)}. Diferença de ${formatBRL(r.diff)}: confira se faltou algum lançamento.`;
}
```
  Imports novos: `loadReconcile` de `@/lib/actions/import`; `cardSideCandidates` de `@/lib/finance/import-rows`; `balanceEffect, compareReconcile, invoiceEffect, invoiceWindowFor, latestBalance, type Reconcile` de `@/lib/finance/reconcile`. Se `formatDateBR` já devolver `dd/mm/aaaa`, o `.slice(0, 5)` dá `dd/mm`.

- [ ] **Step 5:** `npx tsc --noEmit`, `npm test`, `rg "—|–" src/components/finance/import-modal.tsx`.
- [ ] **Step 6: conferir no app** (dev server "zenite", aba já logada): colar uma leitura inventada com Pix no crédito + Pix enviado de mesmo valor e um saldo; ver a linha única com "Pix no crédito" e "No Cartão ...", e o aviso de saldo; num bloco de fatura com `fatura.total`, ver o aviso de fatura mudar ao desmarcar uma linha. Em 375px também. Não clicar em Importar.
- [ ] **Step 7: commit** `feat: revisão mostra o Pix no crédito no cartão e confere fatura e saldo`

### Task 5: Vídeo no `/importar-prints` e guia

**Files:**
- Modify: `.claude/skills/importar-prints/SKILL.md`
- Modify: `docs/importacao/leitura-claude.md`

- [ ] **Step 1: SKILL.md**, trocar o passo 8 ("Gravação de tela fica para a Onda 33...") por:
```md
8. Gravação de tela (`.mp4` ou `.mov` na pasta): para cada vídeo, tire os quadros numa subpasta temporária com
   `ffmpeg -hide_banner -loglevel error -i "<video>" -vf "fps=2,mpdecimate,setpts=N/FRAME_RATE/TB" -vsync vfr "<pasta>/quadros-<nome>/q%04d.png"`,
   leia os quadros em ordem como prints da mesma tela (as regras de prints sobrepostos valem igual) e apague a subpasta no fim.
   Se sobrarem mais de 60 quadros, leia um a cada dois e confira as bordas entre eles. Vídeo só pelo computador: o app do Claude no celular recebe prints.
```
  E no passo 3, "Abra cada imagem da pasta" passa a "Abra cada imagem (e os quadros de cada vídeo) da pasta".

- [ ] **Step 2: leitura-claude.md**, em "Como usar", depois do item dos prints:
```md
5. **Gravação de tela (só no computador):** grave a tela rolando devagar e parando um instante em cada parte, passe o vídeo para a pasta `C:\Users\pedro\Zenite-importar\` e peça `/importar-prints`. O vídeo vira quadros e é lido como prints.
6. **Conferência:** na revisão, um aviso compara o total da fatura (ou o saldo do dia) do print com o que o Zênite terá depois de importar. Verde: confere. Amarelo: mostra a diferença (normalmente faltou algum print).
```
  (renumerar o item "No computador" se precisar). Em Correções:
```md
- 15/12/2026: Pix no crédito. No extrato da conta, o "Crédito liberado" e o Pix de saída de mesmo valor viram um gasto só, no cartão; na fatura, o "PIX CREDITO" é esse mesmo gasto. O formato da leitura não mudou.
```
- [ ] **Step 3:** `rg "—|–" docs/importacao .claude/skills/importar-prints`; commit `docs: vídeo pelo importar-prints e conferência no guia`.

### Task 6: Verificação, dados de 13/12 e registro

- [ ] **Step 1:** `npm test`, `npx tsc --noEmit`, `npm run build`, `rg "—|–" src`.
- [ ] **Step 2: leitura real até a revisão:** reabrir `C:\Users\pedro\Zenite-importar\leitura-2026-12-15-1105.json` no app (sem importar) e conferir: no Extrato Inter o Pix enviado de 13/12 aparece como gasto no Cartão Inter e "Já existe" (está gravado na conta pelo modelo antigo: some depois da conversão), o pagamento de fatura vem com o Cartão Inter escolhido, o aviso de saldo aparece; na Fatura Inter o aviso de fatura aparece com o que falta.
- [ ] **Step 3: conversão dos dados de 13/12 (só com o OK do dono):** mostrar os 3 registros (Pix enviado na conta; as duas pernas "Pix no crédito" do mesmo `transfer_group`) e, com o OK, rodar numa transação: `update transactions set bank_id = null, card_id = <Cartão Inter> where id = <Pix enviado>` e `delete from transactions where transfer_group = '<grupo>'`. Conferir depois: saldo da conta Inter igual, fatura do Cartão Inter igual, Saiu de dezembro igual.
- [ ] **Step 4:** HANDOFF seção 3.38 (o que mudou, arquivos, sem migração, conversão feita) e entrada datada na nota `D:\SegundoCerebro\Projetos\Zênite.md`; commit `docs: Onda 32 no HANDOFF`; pedir o OK para mesclar e enviar.
