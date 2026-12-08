# Estorno no cartão (Onda 28b) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O estorno no cartão (entrada com `card_id`) passa a abater a fatura, o limite usado, o "Saiu" do mês e o gasto da categoria, sem contar em "Entrou".

**Architecture:** Sem migração. Uma regra central (`isCardCredit` / `categoryKindOf` em `src/lib/finance/card-credit.ts`) é usada pela fatura, pelos totais do mês (nova função pura `monthTotals`), pelos gastos por categoria, pela categorização da importação e pelas telas.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Tailwind v4, Supabase. Testes com `node --test` (`npm test`, hooks em `scripts/ts-hooks.mjs`).

Spec: `docs/superpowers/specs/2026-12-08-onda28-estorno-cartao-design.md`.

## Global Constraints

- Estorno = `type = "income"` com `card_id` preenchido. Sem migração, sem coluna nova, valor sempre positivo.
- A categoria do estorno é sempre de despesa (`kind = "expense"`).
- Fatura, `utilizado` e "Saiu" nunca ficam negativos.
- Categoria com total menor ou igual a zero sai da lista de gastos por categoria; `share` é sobre a soma das que ficaram.
- Texto visível ao usuário em pt-BR, NUNCA com travessão (`—` ou `–`). Varredura: `rg "—|–" src`.
- Dados financeiros do dono são reais: nenhum teste ou verificação grava no banco. Fixtures de teste são inventadas.
- Não commitar sem o controlador: o subagente NÃO faz `git commit`; o controlador commita depois de conferir.
- Validação de cada tarefa: `npm test` (todos passando) e `npx tsc --noEmit`. Na última tarefa também `npm run build`.

---

### Task 1: Regra central, fatura, totais do mês e gastos por categoria

**Files:**
- Create: `src/lib/finance/card-credit.ts`
- Create: `src/lib/finance/month-totals.ts`
- Modify: `src/lib/finance/invoice.ts` (cabeçalho de comentário, filtro de `rows` linhas 94-103, `utilizado` linhas 105-111, `total` linhas 113-125)
- Modify: `src/lib/finance/category-totals.ts` (função `categoryTotals`)
- Modify: `src/lib/data/finance.ts:115-131` (troca o cálculo de `income`/`expense` por `monthTotals`)
- Test: `scripts/estorno.test.mjs` (novo)

**Interfaces:**
- Produces:
  - `isCardCredit(t: { type: string; card_id: number | null }): boolean`
  - `categoryKindOf(t: { type: "income" | "expense"; card_id: number | null }): "income" | "expense"`
  - `monthTotals(txs: TotalsTx[]): { income: number; expense: number; balance: number }`

- [ ] **Step 1: Escrever o teste que falha**

Criar `scripts/estorno.test.mjs`:

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/estorno.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { isCardCredit, categoryKindOf } from "../src/lib/finance/card-credit.ts";
import { monthTotals } from "../src/lib/finance/month-totals.ts";
import { buildCardInvoice } from "../src/lib/finance/invoice.ts";
import { categoryTotals } from "../src/lib/finance/category-totals.ts";

let seq = 0;
/** Lançamento inventado com os campos de Transaction. */
function tx(p) {
  seq += 1;
  return {
    id: seq, description: "x", amount: 0, type: "expense", category_id: null, bank_id: null, card_id: null,
    is_card_payment: false, occurred_on: "2026-11-10", purchase_group: null, installments: 1, installment_no: 1,
    is_transfer: false, transfer_group: null, external_id: null, source: "manual", reviewed: true, ...p,
  };
}

test("isCardCredit e categoryKindOf", () => {
  assert.equal(isCardCredit({ type: "income", card_id: 7 }), true);
  assert.equal(isCardCredit({ type: "income", card_id: null }), false);
  assert.equal(isCardCredit({ type: "expense", card_id: 7 }), false);
  assert.equal(categoryKindOf({ type: "income", card_id: 7 }), "expense");
  assert.equal(categoryKindOf({ type: "income", card_id: null }), "income");
  assert.equal(categoryKindOf({ type: "expense", card_id: null }), "expense");
});

// fecha dia 29, vence dia 8: a fatura de dezembro/2026 vai de 2026-10-30 a 2026-11-29
const CARD = { id: 7, closing_day: 29, due_day: 8, opening_invoice: 0 };

test("fatura: estorno entra nas linhas e abate o total e o limite usado", () => {
  const compra = tx({ amount: 100, card_id: 7, occurred_on: "2026-11-10" });
  const estorno = tx({ amount: 30, type: "income", card_id: 7, occurred_on: "2026-11-15" });
  const pagamento = tx({ amount: 50, card_id: 7, is_card_payment: true, bank_id: 1, occurred_on: "2026-11-08" });
  const all = [compra, estorno, pagamento];
  const inv = buildCardInvoice(CARD, all, all, 2026, 12);
  assert.deepEqual(inv.window, { start: "2026-10-30", end: "2026-11-29" });
  assert.equal(inv.total, 70);
  assert.deepEqual(inv.rows.map((r) => r.id), [estorno.id, compra.id]);
  // limite: 100 de compra, menos 30 de estorno, menos 50 de pagamento
  assert.equal(inv.utilizado, 20);
});

test("fatura: estorno maior que as compras não deixa o total negativo", () => {
  const all = [
    tx({ amount: 10, card_id: 7, occurred_on: "2026-11-10" }),
    tx({ amount: 40, type: "income", card_id: 7, occurred_on: "2026-11-12" }),
  ];
  const inv = buildCardInvoice(CARD, all, all, 2026, 12);
  assert.equal(inv.total, 0);
  assert.equal(inv.utilizado, 0);
});

test("fatura sem ciclo: estorno também abate o acumulado", () => {
  const card = { id: 7, closing_day: null, due_day: null, opening_invoice: 0 };
  const all = [
    tx({ amount: 100, card_id: 7, occurred_on: "2026-12-02" }),
    tx({ amount: 25, type: "income", card_id: 7, occurred_on: "2026-12-05" }),
  ];
  const inv = buildCardInvoice(card, all, all, 2026, 12);
  assert.equal(inv.window, null);
  assert.equal(inv.total, 75);
  assert.equal(inv.rows.length, 2);
});

test("monthTotals: estorno sai de Entrou e abate Saiu", () => {
  const t = monthTotals([
    tx({ amount: 1000, type: "income", bank_id: 1 }),
    tx({ amount: 200, bank_id: 1 }),
    tx({ amount: 100, card_id: 7 }),
    tx({ amount: 30, type: "income", card_id: 7 }),
    tx({ amount: 500, card_id: 7, bank_id: 1, is_card_payment: true }),
    tx({ amount: 50, bank_id: 1, is_transfer: true }),
    tx({ amount: 50, type: "income", bank_id: 2, is_transfer: true }),
  ]);
  assert.deepEqual(t, { income: 1000, expense: 270, balance: 730 });
});

test("monthTotals: estorno maior que os gastos deixa Saiu em zero", () => {
  const t = monthTotals([tx({ amount: 10, card_id: 7 }), tx({ amount: 40, type: "income", card_id: 7 })]);
  assert.deepEqual(t, { income: 0, expense: 0, balance: 0 });
});

test("categoryTotals: estorno abate a categoria e categoria zerada sai", () => {
  const cats = [
    { id: 1, name: "Alimentação", icon: "utensils", kind: "expense", monthly_limit: null },
    { id: 2, name: "Lazer", icon: "gamepad-2", kind: "expense", monthly_limit: null },
  ];
  const out = categoryTotals(
    [
      tx({ amount: 100, card_id: 7, category_id: 1 }),
      tx({ amount: 40, type: "income", card_id: 7, category_id: 1 }),
      tx({ amount: 20, type: "income", card_id: 7, category_id: 2 }),
      tx({ amount: 60, bank_id: 1, category_id: null }),
    ],
    cats
  );
  assert.deepEqual(out.map((c) => [c.key, c.total]), [["1", 60], ["none", 60]]);
  assert.deepEqual(out.map((c) => c.share), [0.5, 0.5]);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --import ./scripts/ts-hooks.mjs --test scripts/estorno.test.mjs`
Expected: FAIL (`card-credit.ts` e `month-totals.ts` não existem).

- [ ] **Step 3: Criar `src/lib/finance/card-credit.ts`**

```ts
/**
 * Estorno no cartão (Onda 28b): crédito que a loja devolve na fatura. Não tem coluna própria: é uma
 * entrada ligada a um cartão. O formulário nunca grava entrada em cartão por outro motivo e
 * transferência nunca tem cartão, então "entrada + cartão" só pode ser estorno.
 */
export function isCardCredit(t: { type: string; card_id: number | null }): boolean {
  return t.type === "income" && t.card_id != null;
}

/** Tipo de categoria que o lançamento usa. O estorno usa categoria de despesa (a da compra). */
export function categoryKindOf(t: { type: "income" | "expense"; card_id: number | null }): "income" | "expense" {
  return isCardCredit(t) ? "expense" : t.type;
}
```

- [ ] **Step 4: Criar `src/lib/finance/month-totals.ts`**

```ts
import { isCardCredit } from "./card-credit";

type TotalsTx = { amount: number; type: string; card_id: number | null; is_transfer: boolean; is_card_payment: boolean };

/**
 * "Entrou" e "Saiu" do mês. Só a compra conta como gasto (Onda 25): transferência e pagamento de
 * fatura ficam de fora. O estorno no cartão (Onda 28b) não é entrada: ele abate o gasto, e o
 * "Saiu" nunca fica negativo.
 */
export function monthTotals(txs: TotalsTx[]): { income: number; expense: number; balance: number } {
  let income = 0;
  let spent = 0;
  let refunds = 0;
  for (const t of txs) {
    if (t.is_transfer || t.is_card_payment) continue;
    const v = Number(t.amount) || 0;
    if (isCardCredit(t)) refunds += v;
    else if (t.type === "income") income += v;
    else if (t.type === "expense") spent += v;
  }
  const expense = Math.max(spent - refunds, 0);
  return { income, expense, balance: income - expense };
}
```

- [ ] **Step 5: Ajustar `src/lib/finance/invoice.ts`**

No topo, junto aos imports existentes, adicionar:

```ts
import { isCardCredit } from "./card-credit";
```

No comentário do cabeçalho, trocar a linha
` *  • Com ciclo: a fatura é a soma das DESPESAS do cartão dentro da janela.`
por
` *  • Com ciclo: a fatura é a soma das compras do cartão dentro da janela, menos os estornos
 *    (entrada com card_id, Onda 28b), que também aparecem nas linhas.`

Logo depois de `const num = (v: unknown) => Number(v) || 0;`, adicionar:

```ts
/** Efeito de um lançamento do cartão no saldo: compra soma; pagamento da fatura e estorno abatem. */
const cardDelta = (t: InvoiceTxLike) => (t.is_card_payment || isCardCredit(t) ? -num(t.amount) : num(t.amount));
```

Trocar o filtro de `rows`:

```ts
  const rows = cycleRows
    .filter(
      (t) =>
        t.card_id === card.id &&
        !t.is_card_payment &&
        (t.type === "expense" || isCardCredit(t)) &&
        t.occurred_on >= inicio &&
        t.occurred_on <= fim
    )
    .sort((a, b) => b.occurred_on.localeCompare(a.occurred_on));
```

Trocar o bloco de `utilizado`:

```ts
  // consumo de limite: histórico inteiro, com pagamento e estorno abatendo
  let utilizado = num(card.opening_invoice);
  for (const t of history) {
    if (t.card_id !== card.id) continue;
    utilizado += cardDelta(t);
  }
  utilizado = Math.max(utilizado, 0);
```

Trocar o bloco de `total`:

```ts
  let total: number;
  if (window) {
    total = rows.reduce((s, t) => s + cardDelta(t), 0);
  } else {
    // comportamento antigo: acumulado até o fim do mês visualizado
    total = num(card.opening_invoice);
    for (const t of history) {
      if (t.card_id !== card.id || t.occurred_on > mesEnd) continue;
      total += cardDelta(t);
    }
  }
  total = Math.max(total, 0);
```

- [ ] **Step 6: Ajustar `src/lib/finance/category-totals.ts`**

Adicionar o import no topo:

```ts
import { isCardCredit } from "./card-credit";
```

Trocar o comentário e o corpo de `categoryTotals` até o `return` (mantendo a paleta e o formato de saída):

```ts
/**
 * Gastos do mês por categoria, do maior para o menor. Só a compra conta: ficam de fora
 * transferência e pagamento de fatura (Onda 25), igual a "Saiu" e a totals.expense. O estorno no
 * cartão (Onda 28b) abate a categoria dele; categoria que fica com total zero ou negativo
 * (estorno de compra de outro mês) sai da lista.
 */
export function categoryTotals(transactions: Transaction[], categories: Category[]): CategoryTotal[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const sums = new Map<string, { name: string; icon: string; total: number }>();
  for (const t of transactions) {
    if (t.is_transfer || t.is_card_payment) continue;
    const credit = isCardCredit(t);
    if (t.type !== "expense" && !credit) continue;
    const cat = t.category_id != null ? byId.get(t.category_id) : undefined;
    const key = cat ? String(cat.id) : "none";
    const prev = sums.get(key) ?? { name: cat?.name ?? "Sem categoria", icon: cat?.icon ?? "tag", total: 0 };
    prev.total += (credit ? -1 : 1) * Number(t.amount);
    sums.set(key, prev);
  }
  const kept = [...sums.entries()].filter(([, v]) => v.total > 0);
  const all = kept.reduce((s, [, v]) => s + v.total, 0);
  let i = 0;
  return kept
    .sort((a, b) => b[1].total - a[1].total)
    .map(([key, v]) => ({
      key,
      ...v,
      share: all > 0 ? v.total / all : 0,
      color: key === "none" ? "#94a3b8" : PALETTE[i++ % PALETTE.length],
    }));
}
```

(Se o `.map` atual tiver mais campos do que `key`, `...v`, `share` e `color`, mantenha-os iguais.)

- [ ] **Step 7: Usar `monthTotals` em `src/lib/data/finance.ts`**

Adicionar o import junto aos de `@/lib/finance/...`:

```ts
import { monthTotals } from "@/lib/finance/month-totals";
```

Trocar as linhas 115-123 (`const income = ...` até o fim de `const expense = ...`, incluindo o comentário da Onda 25 entre elas) e o `totals:` do `return` por:

```ts
  // "Entrou" e "Saiu": regra em lib/finance/month-totals.ts (Onda 25: só a compra conta; Onda 28b:
  // estorno no cartão abate o gasto e não é entrada). O cálculo da fatura fica em invoice.ts.
  const totals = monthTotals(monthTransactions);

  return {
    banks,
    cards,
    categories,
    monthTransactions,
    invoiceRowsByCardId,
    totals,
  };
```

- [ ] **Step 8: Rodar os testes e o typecheck**

Run: `npm test` e `npx tsc --noEmit`
Expected: todos os testes passam (os 36 antigos e os 7 novos); `tsc` sem erros.

- [ ] **Step 9: Entregar sem commitar**

Escrever o relatório no arquivo indicado pelo controlador. O controlador commita com a mensagem
`feat(financas): estorno no cartão abate fatura, limite, Saiu e categoria`.

---

### Task 2: Categorização e importação do estorno

**Files:**
- Modify: `src/lib/finance/merchant-key.ts:4-8` (IGNORE)
- Modify: `src/lib/finance/import-rows.ts` (ramo `st.kind === "cartao"` de `classifyRows`)
- Modify: `src/lib/actions/import.ts` (linha `checkCat(r.categoryId, r.type);` do ramo `normal`)
- Modify: `src/components/finance/import-modal.tsx` (`badges`, uso de `badges` e `CategorySelect` da linha)
- Test: `scripts/categorize.test.mjs`, `scripts/import-plan.test.mjs`

**Interfaces:**
- Consumes: `categoryKindOf` de `src/lib/finance/card-credit.ts` (Task 1).
- Produces: `badges(r: ImportRow, refund: boolean)` (interno do modal).

- [ ] **Step 1: Escrever os testes que falham**

Em `scripts/categorize.test.mjs`, adicionar no fim:

```js
test("merchantKey ignora a palavra estorno", () => {
  assert.equal(merchantKey("ESTORNO LOJA EXEMPLO"), merchantKey("LOJA EXEMPLO"));
  assert.equal(merchantKey("ESTORNO LOJA EXEMPLO"), "loja exemplo");
});
```

Em `scripts/import-plan.test.mjs`, adicionar no fim:

```js
test("classifyRows: estorno na fatura pega a categoria de despesa da compra", () => {
  const ctx = { rules: [], history: { "loja exemplo": [{ categoryId: 3, type: "expense", count: 2, last: "2026-11-01" }] }, categories: CATS };
  const st = {
    layout: "inter-cartao", kind: "cartao", bank: "Inter", holder: null, cardLast4: [], dueDate: "2026-12-08", total: 20,
    txs: [
      { id: "a", date: "2026-11-05", description: "LOJA EXEMPLO", amount: -50, installment: null },
      { id: "b", date: "2026-11-09", description: "ESTORNO LOJA EXEMPLO", amount: 30, installment: null },
    ],
  };
  const rows = classifyRows(st, ctx, BANKS, CARDS);
  assert.deepEqual(rows.map((r) => [r.kind, r.type, r.categoryId, r.source]), [
    ["normal", "expense", 3, "history"],
    ["normal", "income", 3, "history"],
  ]);
  assert.equal(isPending(rows[1]), false);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --import ./scripts/ts-hooks.mjs --test scripts/categorize.test.mjs scripts/import-plan.test.mjs`
Expected: FAIL nos dois testes novos (a chave inclui "estorno" e o estorno não acha histórico de despesa).

- [ ] **Step 3: `merchant-key.ts`: ignorar "estorno"**

```ts
const IGNORE = new Set([
  "dl", "ifd", "ebn", "pg", "pag", "mp", "jim", "com", "infpay",
  "pix", "enviado", "recebido", "rem", "des", "cp", "ted", "doc",
  "de", "da", "do", "dos", "das", "e", "parc", "parcela", "estorno",
]);
```

- [ ] **Step 4: `import-rows.ts`: categoria de despesa na fatura**

No ramo `if (st.kind === "cartao") {` de `classifyRows`, trocar
`const cat = suggestCategory(t.description, type, ctx);`
por:

```ts
      // na fatura tudo usa categoria de despesa: o crédito (estorno) abate a categoria da compra
      const cat = suggestCategory(t.description, "expense", ctx);
```

- [ ] **Step 5: `actions/import.ts`: conferir a categoria do estorno como despesa**

Adicionar o import:

```ts
import { categoryKindOf } from "@/lib/finance/card-credit";
```

No ramo `if (r.kind === "normal") {`, trocar `checkCat(r.categoryId, r.type);` por:

```ts
      checkCat(r.categoryId, categoryKindOf({ type: r.type, card_id: cardId }));
```

- [ ] **Step 6: `import-modal.tsx`: etiqueta "Estorno" e categorias de despesa**

Trocar a assinatura e o começo de `badges`:

```ts
function badges(r: ImportRow, refund: boolean): { label: string; tone: Tone }[] {
  const out: { label: string; tone: Tone }[] = [];
  if (r.duplicate) out.push({ label: r.installment ? "Já lançada" : "Já existe", tone: "muted" });
  if (r.kind === "invoice_payment") return [...out, { label: "Pagamento da fatura anterior", tone: "muted" }];
  if (r.kind === "transfer") return [...out, { label: "Transferência", tone: "info" }];
  if (r.kind === "card_payment") return [...out, { label: "Pagamento de fatura", tone: "warn" }];
  if (refund) out.push({ label: "Estorno", tone: "info" });
  if (r.installment) out.push({ label: `Parcela ${r.installment.no} de ${r.installment.total}`, tone: "info" });
```

(o resto de `badges` não muda). Dentro do componente, logo depois de `const isCard = st?.kind === "cartao";`, adicionar:

```ts
  /** Crédito na fatura do cartão que não é pagamento: estorno, com categoria de despesa. */
  const isRefund = (r: ImportRow) => isCard && r.kind === "normal" && r.type === "income";
```

Na lista, trocar `{badges(r).map((b) => (` por `{badges(r, isRefund(r)).map((b) => (` e o `CategorySelect` da linha por:

```tsx
                      <CategorySelect
                        value={r.categoryId}
                        categories={categories.filter((c) => c.kind === (isRefund(r) ? "expense" : r.type))}
                        kind={isRefund(r) ? "expense" : r.type}
                        disabled={r.skip}
                        onChange={(id) => update(r.id, { categoryId: id, source: id === null ? "none" : "manual" })}
                      />
```

- [ ] **Step 7: Rodar os testes e o typecheck**

Run: `npm test` e `npx tsc --noEmit`
Expected: todos passam; `tsc` sem erros.

- [ ] **Step 8: Entregar sem commitar**

Relatório no arquivo indicado. O controlador commita com
`feat(importacao): estorno na fatura usa categoria de despesa e etiqueta Estorno`.

---

### Task 3: Telas (formulário, lista, fatura e detalhe)

**Files:**
- Modify: `src/components/finance/transaction-form-sheet.tsx`
- Modify: `src/components/finance/transactions-view.tsx` (meta da linha, perto da linha 203)
- Modify: `src/components/finance/card-invoice-rows.tsx` (descrição e valor da linha)
- Modify: `src/components/finance/transaction-sheet.tsx` (título e `CategorySelect`)

**Interfaces:**
- Consumes: `isCardCredit`, `categoryKindOf` de `@/lib/finance/card-credit` (Task 1).

- [ ] **Step 1: Formulário de novo lançamento**

Em `transaction-form-sheet.tsx`:

Imports: adicionar `import { GlassCheckbox } from "@/components/ui/glass-checkbox";`.

Estado, depois de `const [parcelas, setParcelas] = useState("1");`:

```ts
  const [estorno, setEstorno] = useState(false);
```

No `submit`, trocar o ramo `else if (tipo === "card") { ... }` por:

```ts
      } else if (tipo === "card") {
        if (!cardId) throw new Error("Escolha o cartão.");
        // estorno: crédito no cartão (entrada com card_id), sempre à vista
        const input = { description: description.trim(), amount: value, type: estorno ? ("income" as const) : ("expense" as const), category_id: categoryId, bank_id: null, card_id: Number(cardId), is_card_payment: false, occurred_on: date };
        if (!estorno && nParcelas > 1) await createInstallmentPurchase({ ...input, installments: nParcelas });
        else await createTransaction(input);
```

No `PillTabs`, trocar `onChange={(v) => { setTipo(v); setCategoryId(null); }}` por
`onChange={(v) => { setTipo(v); setCategoryId(null); setEstorno(false); }}`.

No rótulo do valor, trocar `{tipo === "card" && nParcelas > 1 ? "Valor total" : "Valor"}` por
`{tipo === "card" && !estorno && nParcelas > 1 ? "Valor total" : "Valor"}`.

Trocar o bloco `tipo === "card" ? ( <> ... </> )` por:

```tsx
      ) : tipo === "card" ? (
        <>
          <div className={estorno ? "space-y-1.5" : "grid grid-cols-[minmax(0,1fr)_6rem] gap-3"}>
            <div className="space-y-1.5"><span className={LABEL}>Cartão</span><SelectMenu value={cardId} options={cards.map((c) => ({ value: String(c.id), label: c.name }))} onChange={setCardId} placeholder="Cartão" /></div>
            {!estorno && (
              <label className="block space-y-1.5">
                <span className={LABEL}>Parcelas</span>
                <input type="number" min={1} max={48} className={GLASS_FIELD} value={parcelas} onChange={(e) => setParcelas(e.target.value)} />
              </label>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm text-white/85">
            <GlassCheckbox checked={estorno} onChange={setEstorno} />
            É estorno (a loja devolveu e o valor abate a fatura)
          </label>
          {fatura && (
            <p className="text-xs text-white/60">
              {estorno ? "Abate a fatura de " : "Cai na fatura de "}
              {fatura.charAt(0).toUpperCase() + fatura.slice(1)}
              {!estorno && nParcelas > 1 && value > 0 ? `, ${nParcelas}x de ${formatBRL(value / nParcelas)}` : ""}.
            </p>
          )}
        </>
```

A categoria continua `kind = "expense"` (a variável `kind` já vale `"expense"` quando `tipo === "card"`).

- [ ] **Step 2: Lista de lançamentos**

Em `transactions-view.tsx`, adicionar `import { isCardCredit } from "@/lib/finance/card-credit";` e trocar a linha do `meta`:

```tsx
                        {t.is_transfer ? "Transferência" : t.is_card_payment ? "Pagamento de fatura" : `${isCardCredit(t) ? "Estorno · " : ""}${isPending && c ? `regra: ${c.name}` : c?.name ?? "Sem categoria"}`}
```

(O valor já sai com "+" em verde, porque é `income` e não é transferência.)

- [ ] **Step 3: Linhas da fatura na carteira**

Em `card-invoice-rows.tsx`, adicionar `import { isCardCredit } from "@/lib/finance/card-credit";`. Dentro do `transactions.map`, depois de `const editando = editingId === t.id;`:

```ts
            const credit = isCardCredit(t);
```

Trocar a descrição:

```tsx
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-sm font-medium">{t.description}</span>
                    {credit && <span className="shrink-0 rounded-full bg-sky-400/15 px-2 py-0.5 text-[11px] font-medium text-sky-200">Estorno</span>}
                  </span>
```

e o valor:

```tsx
                <span className={cn("w-28 shrink-0 text-right text-sm font-semibold tabular-nums", credit ? "text-emerald-300" : "text-white")}>
                  {credit ? `+${formatBRL(Number(t.amount))}` : formatBRL(-Number(t.amount))}
                </span>
```

Atualizar o comentário do componente: "lista as compras e os estornos que compõem `fatura_mes`".

- [ ] **Step 4: Detalhe do lançamento**

Em `transaction-sheet.tsx`, adicionar `import { isCardCredit, categoryKindOf } from "@/lib/finance/card-credit";`. Trocar o `title`:

```tsx
      title={tx.is_transfer ? "Transferência" : tx.is_card_payment ? "Pagamento de fatura" : isCardCredit(tx) ? "Estorno" : "Lançamento"}
```

e o `CategorySelect`:

```tsx
          <CategorySelect value={categoryId} categories={categories} kind={categoryKindOf(tx)} onChange={setCategoryId} />
```

- [ ] **Step 5: Validar**

Run: `npm test`, `npx tsc --noEmit`, `npm run build` e `rg "—|–" src`
Expected: testes e build OK; a varredura não acha travessão em texto visível.

- [ ] **Step 6: Entregar sem commitar**

Relatório no arquivo indicado. O controlador commita com
`feat(financas): telas do estorno (chave no formulário, etiqueta e valor em verde)`.
A conferência no navegador é do controlador: o formulário com a chave ligada (sem salvar) e a importação
de um PDF de cartão até a tela de revisão (sem clicar em "Importar").
