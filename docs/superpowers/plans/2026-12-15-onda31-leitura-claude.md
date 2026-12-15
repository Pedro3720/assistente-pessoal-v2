# Onda 31: importar prints pela leitura do Claude, plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a janela Importar aceita o texto de leitura que o Claude gera a partir dos prints do Inter e do Bradesco (colado ou em `.json`) e leva cada bloco para a mesma revisão da importação em PDF, com as regras novas de pendente, Pix no crédito, categoria do banco e ciclo do cartão.

**Architecture:** um leitor puro (`src/lib/parsers/claude/reading.ts`) valida o JSON com zod e converte cada bloco no `ParsedStatement` que o PDF já usa. As regras novas entram em `import-rows.ts` e `import-plan.ts` (funções puras, testadas com `node --test`). O servidor ganha a linha `card_cash` e o `cardCycle` opcional. A janela ganha a caixa "Colar leitura do Claude", os blocos e os selos novos. As instruções do Claude ficam em `docs/importacao/leitura-claude.md` e no comando `.claude/skills/importar-prints/SKILL.md`.

**Tech Stack:** Next.js 16, React 19, TypeScript estrito, Tailwind v4, zod, Supabase. Testes: `npm test` (`node --import ./scripts/ts-hooks.mjs --test scripts/*.test.mjs`).

## Global Constraints
- Nunca usar travessão (`—` ou `–`) em texto visível nem em docs; conferir com `rg "—|–" src docs/importacao .claude/skills`.
- Prints e leituras reais nunca entram no repositório; testes só com dados inventados.
- Conferência manual com dados reais só até a tela de revisão, sem clicar em Importar.
- Sem migração de banco nesta onda.
- Formato: JSON com `"zenite": 1` e `blocos`; `tela` em `inter-conta | inter-cartao | bradesco-conta | bradesco-cartao`; `valor` negativo é saída (débito na conta, compra no cartão), positivo é entrada.
- Pendente com mesma loja (`merchantKey`), data ±2 dias e valor até 10% diferente: "Possível duplicado", desmarcada.
- Ciclo sugerido: fechamento = dia do `melhor_dia` menos 1 (melhor dia 01 vira fechamento 31), vencimento = dia do `vencimento`.
- Commits com `git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "<msg>" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`.

---

### Task 1: leitor do texto do Claude

**Files:**
- Modify: `src/lib/parsers/pdf/types.ts`
- Create: `src/lib/parsers/claude/reading.ts`
- Test: `scripts/claude-reading.test.mjs`

**Interfaces:**
- Produces: `parseReading(text: string, today: string): ParsedStatement[]` (lança `Error` com mensagem em português); campos novos opcionais em `StatementTx` (`pending?: boolean`, `bankCategory?: string | null`, `cardCash?: boolean`) e em `ParsedStatement` (`cycle?: { closingDay: number; dueDay: number } | null`, `balances?: { date: string; balance: number }[]`).

- [ ] **Step 1: tipos novos** em `src/lib/parsers/pdf/types.ts`:

```ts
export type StatementTx = {
  id: string;
  date: string; // AAAA-MM-DD
  description: string;
  amount: number;
  installment: { no: number; total: number } | null;
  /** compra ainda não confirmada ("PENDING" no Inter) */
  pending?: boolean;
  /** categoria que o próprio banco mostra (Inter cartão) */
  bankCategory?: string | null;
  /** valor principal do Pix no crédito (transferência do cartão para a conta) */
  cardCash?: boolean;
};

export type ParsedStatement = {
  layout: StatementLayout | "arquivo";
  kind: "conta" | "cartao";
  bank: "Bradesco" | "Inter" | null;
  holder: string | null;
  cardLast4: string[];
  dueDate: string | null;
  total: number | null;
  txs: StatementTx[];
  /** ciclo do cartão lido no print da fatura (melhor dia de compra e vencimento) */
  cycle?: { closingDay: number; dueDay: number } | null;
  /** saldo do dia mostrado na tela (usado na Onda 33) */
  balances?: { date: string; balance: number }[];
};
```

- [ ] **Step 2: teste que falha** em `scripts/claude-reading.test.mjs`:

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/claude-reading.test.mjs
// Dados inventados (nunca dados reais do dono).
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseReading } from "../src/lib/parsers/claude/reading.ts";

const TODAY = "2026-12-15";
const tx = (o) => ({ parcela: null, pendente: false, categoria_banco: null, tipo: null, ...o });
const wrap = (blocos) => JSON.stringify({ zenite: 1, blocos });
const FENCE = "`".repeat(3);

test("aceita cercas de código e texto em volta", () => {
  const body = wrap([{ tela: "inter-conta", final_cartao: null, titular: "MARIA TESTE", fatura: null, saldos: [], lancamentos: [tx({ data: "13/12/2026", descricao: "Pix enviado Joao", valor: -50 })] }]);
  const [st] = parseReading("Aqui está:\n```json\n" + body + "\n```\nPronto.", TODAY);
  assert.equal(st.layout, "inter-conta");
  assert.equal(st.kind, "conta");
  assert.equal(st.bank, "Inter");
  assert.equal(st.holder, "MARIA TESTE");
  assert.deepEqual(st.txs.map((t) => [t.date, t.amount, t.description]), [["2026-12-13", -50, "Pix enviado Joao"]]);
});

test("data sem ano: o ano mais recente que não passa de amanhã", () => {
  const [st] = parseReading(wrap([{ tela: "bradesco-conta", final_cartao: null, titular: null, fatura: null, saldos: [], lancamentos: [
    tx({ data: "30/11", descricao: "Pix recebido", valor: 10 }),
    tx({ data: "16/12", descricao: "Amanha", valor: -1 }),
    tx({ data: "20/12", descricao: "Ano passado", valor: -2 }),
  ] }]), TODAY);
  assert.deepEqual(st.txs.map((t) => t.date), ["2026-11-30", "2026-12-16", "2025-12-20"]);
});

test("cartão: vencimento depois da compra mais nova, ciclo, pendente, parcela, Pix no crédito", () => {
  const [st] = parseReading(wrap([{ tela: "inter-cartao", final_cartao: "1234", titular: "MARIA TESTE",
    fatura: { vencimento: "12/01", melhor_dia: "06/01", total: 100.5 }, saldos: [],
    lancamentos: [
      tx({ data: "14/12", descricao: "Uber UBER * PENDING", valor: -9.43, pendente: true, categoria_banco: "Transporte" }),
      tx({ data: "05/11", descricao: "Loja X", valor: -60, parcela: "2/6" }),
      tx({ data: "13/12", descricao: "PIX CREDITO", valor: -50, tipo: "pix_credito" }),
      tx({ data: "13/12", descricao: "SALDO ANTERIOR", valor: -999 }),
    ] }]), TODAY);
  assert.equal(st.kind, "cartao");
  assert.deepEqual(st.cardLast4, ["1234"]);
  assert.equal(st.dueDate, "2027-01-12");
  assert.deepEqual(st.cycle, { closingDay: 5, dueDay: 12 });
  assert.equal(st.total, 100.5);
  assert.equal(st.txs.length, 3, "SALDO ANTERIOR fica de fora");
  assert.equal(st.txs[0].pending, true);
  assert.equal(st.txs[0].bankCategory, "Transporte");
  assert.deepEqual(st.txs[1].installment, { no: 2, total: 6 });
  assert.equal(st.txs[2].cardCash, true);
});

test("melhor dia 01: fechamento no último dia (31)", () => {
  const [st] = parseReading(wrap([{ tela: "bradesco-cartao", final_cartao: null, titular: null,
    fatura: { vencimento: "10/01", melhor_dia: "01/01", total: null }, saldos: [],
    lancamentos: [tx({ data: "09/12", descricao: "Loja", valor: -5 })] }]), TODAY);
  assert.deepEqual(st.cycle, { closingDay: 31, dueDay: 10 });
});

test("vários blocos e ids únicos", () => {
  const b = (tela) => ({ tela, final_cartao: null, titular: null, fatura: null, saldos: [{ data: "13/12", saldo: 15.51 }], lancamentos: [tx({ data: "13/12", descricao: "A", valor: -1 })] });
  const out = parseReading(wrap([b("inter-conta"), b("bradesco-conta")]), TODAY);
  assert.equal(out.length, 2);
  assert.equal(out[1].bank, "Bradesco");
  assert.notEqual(out[0].txs[0].id, out[1].txs[0].id);
  assert.deepEqual(out[0].balances, [{ date: "2026-12-13", balance: 15.51 }]);
});

test("erros com o lugar do problema", () => {
  assert.throws(() => parseReading("oi", TODAY), /não é uma leitura do Claude/);
  assert.throws(() => parseReading(JSON.stringify({ zenite: 2, blocos: [] }), TODAY), /não é uma leitura do Claude/);
  const bad = wrap([{ tela: "inter-conta", final_cartao: null, titular: null, fatura: null, saldos: [], lancamentos: [tx({ data: "31/02/2026", descricao: "X", valor: -1 })] }]);
  assert.throws(() => parseReading(bad, TODAY), /bloco 1, lançamento 1/);
  const zero = wrap([{ tela: "inter-conta", final_cartao: null, titular: null, fatura: null, saldos: [], lancamentos: [tx({ data: "01/12", descricao: "X", valor: 0 })] }]);
  assert.throws(() => parseReading(zero, TODAY), /bloco 1, lançamento 1/);
  assert.throws(() => parseReading(wrap([]), TODAY), /nenhum bloco/i);
});
```

- [ ] **Step 3: rodar e ver falhar:** `node --import ./scripts/ts-hooks.mjs --test scripts/claude-reading.test.mjs` → FAIL (módulo não existe).

- [ ] **Step 4: implementar** `src/lib/parsers/claude/reading.ts`:

```ts
import { z } from "zod";
import type { ParsedStatement, StatementLayout, StatementTx } from "@/lib/parsers/pdf/types";
import { addDaysISO } from "@/lib/dates";
import { normalizeText } from "@/lib/finance/text";

const TELAS = ["inter-conta", "inter-cartao", "bradesco-conta", "bradesco-cartao"] as const;
const dateText = z.string().trim().regex(/^\d{1,2}\/\d{1,2}(\/\d{4})?$/, "data inválida");
const money = z.number().finite();

const lancamento = z.object({
  data: dateText,
  descricao: z.string().trim().min(1).max(200),
  valor: money.refine((v) => v !== 0, "valor zero"),
  parcela: z.string().trim().regex(/^\d{1,2}\/\d{1,2}$/).nullable().optional(),
  pendente: z.boolean().nullable().optional(),
  categoria_banco: z.string().trim().max(60).nullable().optional(),
  tipo: z.literal("pix_credito").nullable().optional(),
});

const bloco = z.object({
  tela: z.enum(TELAS),
  final_cartao: z.string().trim().regex(/^\d{4}$/).nullable().optional(),
  titular: z.string().trim().max(120).nullable().optional(),
  fatura: z
    .object({ vencimento: dateText.nullable().optional(), melhor_dia: dateText.nullable().optional(), total: money.nullable().optional() })
    .nullable()
    .optional(),
  saldos: z.array(z.object({ data: dateText, saldo: money })).optional(),
  lancamentos: z.array(z.unknown()),
});

const leitura = z.object({ zenite: z.literal(1), blocos: z.array(z.unknown()) });

const NOT_READING = "Esse texto não é uma leitura do Claude no formato do Zênite.";

/** Primeiro objeto JSON do texto que tem a chave "zenite" (aceita cercas de código e texto em volta). */
function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  if (start === -1) throw new Error(NOT_READING);
  for (let end = text.lastIndexOf("}"); end > start; end = text.lastIndexOf("}", end - 1)) {
    try {
      const v = JSON.parse(text.slice(start, end + 1));
      if (v && typeof v === "object" && "zenite" in v) return v;
    } catch {
      // tenta um fechamento anterior
    }
  }
  throw new Error(NOT_READING);
}

const pad = (n: number) => String(n).padStart(2, "0");
const validDay = (y: number, m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate();

/** "13/12/2026" vira ISO; "13/12" ganha o ano que deixa a data mais recente sem passar de `limit`. */
function toISO(text: string, limit: string): string | null {
  const [d, m, y] = text.split("/").map(Number);
  if (y) return validDay(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null;
  const ly = Number(limit.slice(0, 4));
  for (const year of [ly, ly - 1]) {
    if (!validDay(year, m, d)) continue;
    const iso = `${year}-${pad(m)}-${pad(d)}`;
    if (iso <= limit) return iso;
  }
  return null;
}

/** Vencimento "12/01": o primeiro ano em que ele fica depois da compra mais nova do bloco. */
function dueISO(text: string, newest: string): string | null {
  const [d, m, y] = text.split("/").map(Number);
  if (y) return validDay(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null;
  const ny = Number(newest.slice(0, 4));
  for (const year of [ny, ny + 1]) {
    if (!validDay(year, m, d)) continue;
    const iso = `${year}-${pad(m)}-${pad(d)}`;
    if (iso > newest) return iso;
  }
  return null;
}

/** Leitura do Claude em blocos, no mesmo formato que o PDF entrega. `today` em AAAA-MM-DD. */
export function parseReading(text: string, today: string): ParsedStatement[] {
  const root = leitura.safeParse(extractJson(text));
  if (!root.success) throw new Error(NOT_READING);
  if (root.data.blocos.length === 0) throw new Error("A leitura não tem nenhum bloco.");
  const limit = addDaysISO(today, 1);

  return root.data.blocos.map((raw, bi) => {
    const where = `bloco ${bi + 1}`;
    const b = bloco.safeParse(raw);
    if (!b.success) throw new Error(`${NOT_READING} Problema no ${where}: ${b.error.issues[0]?.message ?? "formato"}.`);
    const blk = b.data;
    const isCard = blk.tela.endsWith("cartao");
    const txs: StatementTx[] = [];
    blk.lancamentos.forEach((rawTx, ti) => {
      const place = `${where}, lançamento ${ti + 1}`;
      const l = lancamento.safeParse(rawTx);
      if (!l.success) throw new Error(`Problema no ${place}: ${l.error.issues[0]?.message ?? "formato"}.`);
      const t = l.data;
      if (normalizeText(t.descricao).startsWith("saldo anterior")) return;
      const date = toISO(t.data, limit);
      if (!date) throw new Error(`Problema no ${place}: data inválida (${t.data}).`);
      const [no, total] = t.parcela ? t.parcela.split("/").map(Number) : [0, 0];
      txs.push({
        id: `c${bi}-${ti}`,
        date,
        description: t.descricao,
        amount: Math.round(t.valor * 100) / 100,
        installment: t.parcela && total >= 2 && no >= 1 && no <= total ? { no, total } : null,
        pending: t.pendente === true,
        bankCategory: t.categoria_banco ?? null,
        cardCash: t.tipo === "pix_credito",
      });
    });
    if (txs.length === 0) throw new Error(`O ${where} não tem lançamentos.`);

    const newest = txs.map((t) => t.date).sort().at(-1)!;
    const venc = isCard && blk.fatura?.vencimento ? dueISO(blk.fatura.vencimento, newest) : null;
    let cycle: ParsedStatement["cycle"] = null;
    if (isCard && blk.fatura?.vencimento && blk.fatura?.melhor_dia) {
      const best = Number(blk.fatura.melhor_dia.split("/")[0]);
      const due = Number(blk.fatura.vencimento.split("/")[0]);
      if (best >= 1 && best <= 31 && due >= 1 && due <= 31) cycle = { closingDay: best === 1 ? 31 : best - 1, dueDay: due };
    }
    const balances = (blk.saldos ?? [])
      .map((s) => ({ date: toISO(s.data, limit), balance: s.saldo }))
      .filter((s): s is { date: string; balance: number } => s.date !== null);

    return {
      layout: blk.tela as StatementLayout,
      kind: isCard ? "cartao" : "conta",
      bank: blk.tela.startsWith("inter") ? "Inter" : "Bradesco",
      holder: blk.titular ?? null,
      cardLast4: blk.final_cartao ? [blk.final_cartao] : [],
      dueDate: venc,
      total: isCard ? blk.fatura?.total ?? null : null,
      txs,
      cycle,
      balances,
    };
  });
}
```

- [ ] **Step 5: rodar** `node --import ./scripts/ts-hooks.mjs --test scripts/claude-reading.test.mjs` → PASS; depois `npm test` (todos passam) e `npx tsc --noEmit` sem erro.

- [ ] **Step 6: commit** `feat: leitor do texto de leitura do Claude (Onda 31)` com os 3 arquivos.

---

### Task 2: regras novas da revisão

**Files:**
- Modify: `src/lib/finance/import-rows.ts`
- Modify: `src/lib/finance/import-plan.ts`
- Test: `scripts/claude-rules.test.mjs`

**Interfaces:**
- Consumes: `StatementTx.pending/bankCategory/cardCash`, `ParsedStatement.cycle` (Task 1).
- Produces:
  - `RowKind` ganha `"card_cash"`; `ImportRow` ganha `pending: boolean` e `nearDup: number | null` (valor da transação parecida já gravada).
  - `card_cash` usa `cardId` (no extrato da conta) ou `otherBankId` (na fatura) como a outra ponta.
  - `findNearDuplicates(rows: NearCandidate[], existing: ExistingTx[], taken: Set<string>): Map<string, number>` em `import-plan.ts`; `ExistingTx` ganha `description?: string`.
  - `cycleChange(card: { closing_day: number | null; due_day: number | null }, cycle: { closingDay: number; dueDay: number } | null | undefined): { closingDay: number; dueDay: number; checked: boolean } | null` em `import-rows.ts`.
  - `toPayloadRows` devolve linhas `{ kind: "card_cash", amount, date, cardId: number | null, bankId: number | null }`.

- [ ] **Step 1: teste que falha** em `scripts/claude-rules.test.mjs`:

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/claude-rules.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyRows, cycleChange, dupCandidates, isPending, toPayloadRows } from "../src/lib/finance/import-rows.ts";
import { findDuplicateIds, findNearDuplicates } from "../src/lib/finance/import-plan.ts";

const ctx = { rules: [], history: {}, categories: [{ id: 7, name: "Transporte", kind: "expense" }, { id: 8, name: "Saúde", kind: "expense" }] };
const banks = [{ id: 1, name: "Inter" }, { id: 2, name: "Bradesco" }];
const cards = [{ id: 10, name: "Cartão Inter", bank_id: 1, last4: null }];
const st = (kind, txs, extra = {}) => ({ layout: kind === "cartao" ? "inter-cartao" : "inter-conta", kind, bank: "Inter", holder: "MARIA TESTE", cardLast4: [], dueDate: kind === "cartao" ? "2027-01-12" : null, total: null, txs, ...extra });
const t = (o) => ({ installment: null, ...o });

test("Pix no crédito na conta: card_cash apontando para o cartão do banco", () => {
  const [r] = classifyRows(st("conta", [t({ id: "a", date: "2026-12-13", description: "Crédito liberado Pix No Crédito", amount: 50, cardCash: true })]), ctx, banks, cards);
  assert.equal(r.kind, "card_cash");
  assert.equal(r.cardId, 10);
  assert.equal(isPending(r), false);
  const out = toPayloadRows([r], null);
  assert.deepEqual(out.rows, [{ kind: "card_cash", amount: 50, date: "2026-12-13", cardId: 10, bankId: null }]);
});

test("Pix no crédito na fatura: card_cash apontando para a conta do banco", () => {
  const [r] = classifyRows(st("cartao", [t({ id: "a", date: "2026-12-13", description: "PIX CREDITO", amount: -50, cardCash: true })]), ctx, banks, cards);
  assert.equal(r.kind, "card_cash");
  assert.equal(r.otherBankId, 1);
  assert.deepEqual(toPayloadRows([r], null).rows, [{ kind: "card_cash", amount: 50, date: "2026-12-13", cardId: null, bankId: 1 }]);
  assert.equal(toPayloadRows([{ ...r, otherBankId: null }], null).error, "Escolha a conta dos Pix no crédito.");
});

test("card_cash conta como transferência no Já existe", () => {
  const [r] = classifyRows(st("conta", [t({ id: "a", date: "2026-12-13", description: "Pix No Crédito", amount: 50, cardCash: true })]), ctx, banks, cards);
  const existing = [{ id: 1, amount: 50, type: "income", occurred_on: "2026-12-13", is_transfer: true, installments: 1, installment_no: 1 }];
  assert.deepEqual([...findDuplicateIds(dupCandidates([r]), existing)], ["a"]);
});

test("pendente e categoria do banco", () => {
  const [r] = classifyRows(st("cartao", [t({ id: "a", date: "2026-12-14", description: "Uber UBER * PENDING", amount: -9.43, pending: true, bankCategory: "transporte" })]), ctx, banks, cards);
  assert.equal(r.pending, true);
  assert.equal(r.categoryId, 7);
  assert.equal(r.source, "keyword");
  const [s] = classifyRows(st("cartao", [t({ id: "b", date: "2026-12-14", description: "Loja sem nome", amount: -5, bankCategory: "Outros" })]), ctx, banks, cards);
  assert.equal(s.categoryId, null, "categoria do banco sem par fica sem sugestão");
});

test("fatura sem vencimento: parcela entra como compra comum com (n/t) na descrição", () => {
  const [r] = classifyRows(st("cartao", [t({ id: "a", date: "2026-11-05", description: "Loja X", amount: -60, installment: { no: 2, total: 6 } })], { dueDate: null }), ctx, banks, cards);
  assert.equal(r.kind, "normal");
  assert.equal(r.installment, null);
  assert.equal(r.description, "Loja X (2/6)");
});

test("findNearDuplicates: mesma loja, 2 dias, até 10%", () => {
  const rows = [
    { id: "a", amount: 9.43, type: "expense", date: "2026-12-14", description: "Uber UBER * PENDING" },
    { id: "b", amount: 30, type: "expense", date: "2026-12-14", description: "Uber UBER * PENDING" },
    { id: "c", amount: 9.43, type: "expense", date: "2026-12-14", description: "Padaria Boa" },
  ];
  const existing = [{ id: 5, amount: 10.1, type: "expense", occurred_on: "2026-12-15", is_transfer: false, installments: 1, installment_no: 1, description: "UBER UBER" }];
  const near = findNearDuplicates(rows, existing, new Set());
  assert.deepEqual([...near], [["a", 10.1]]);
  assert.equal(findNearDuplicates(rows, existing, new Set(["a"])).size, 0, "linha já marcada Já existe não entra");
});

test("cycleChange", () => {
  assert.deepEqual(cycleChange({ closing_day: null, due_day: null }, { closingDay: 5, dueDay: 12 }), { closingDay: 5, dueDay: 12, checked: true });
  assert.deepEqual(cycleChange({ closing_day: 4, due_day: 12 }, { closingDay: 5, dueDay: 12 }), { closingDay: 5, dueDay: 12, checked: false });
  assert.equal(cycleChange({ closing_day: 5, due_day: 12 }, { closingDay: 5, dueDay: 12 }), null);
  assert.equal(cycleChange({ closing_day: null, due_day: null }, null), null);
});
```

- [ ] **Step 2: rodar e ver falhar:** `node --import ./scripts/ts-hooks.mjs --test scripts/claude-rules.test.mjs` → FAIL.

- [ ] **Step 3: `import-plan.ts`.** Em `ExistingTx`, acrescentar `description?: string;`. No fim do arquivo:

```ts
import { merchantKey } from "./merchant-key";

/** Linha que pode ser a mesma compra de antes com outro valor (pendente que confirmou). */
export type NearCandidate = { id: string; amount: number; type: Kind; date: string; description: string };

/**
 * Compra parecida já gravada: mesma loja (`merchantKey`), mesmo tipo, até 2 dias e valor até 10% diferente.
 * Ignora as linhas em `taken` (já são "Já existe") e usa cada transação gravada uma vez só.
 * Devolve id da linha -> valor da transação gravada.
 */
export function findNearDuplicates(rows: NearCandidate[], existing: ExistingTx[], taken: Set<string>): Map<string, number> {
  const out = new Map<string, number>();
  const used = new Set<number>();
  for (const r of rows) {
    if (taken.has(r.id)) continue;
    const key = merchantKey(r.description);
    if (!key) continue;
    const hit = existing.find(
      (e) =>
        !used.has(e.id) &&
        !e.is_transfer &&
        e.installments <= 1 &&
        e.type === r.type &&
        e.description !== undefined &&
        merchantKey(e.description) === key &&
        dayDiff(e.occurred_on, r.date) <= 2 &&
        Math.abs(e.amount - r.amount) <= r.amount * 0.1
    );
    if (hit) {
      used.add(hit.id);
      out.set(r.id, hit.amount);
    }
  }
  return out;
}
```

(`import { merchantKey }` vai no topo, junto dos outros imports.)

- [ ] **Step 4: `import-rows.ts`.** Mudanças:

1. Tipo e linha:
```ts
export type RowKind = "normal" | "installment" | "transfer" | "card_payment" | "invoice_payment" | "card_cash";
```
e em `ImportRow`, depois de `duplicate: boolean;`:
```ts
  /** compra ainda não confirmada no banco */
  pending: boolean;
  /** valor da compra parecida já gravada ("Possível duplicado"), ou null */
  nearDup: number | null;
```
Atualizar o comentário de `RowKind` com `card_cash: Pix no crédito (transferência do cartão para a conta)`.

2. Sugestão pela categoria do banco (função nova, acima de `classifyRows`):
```ts
/** Sem regra e sem histórico, a categoria que o banco mostra vira sugestão quando o usuário tem uma com o mesmo nome. */
function withBankCategory(cat: { categoryId: number | null; source: CategorySource }, bankCategory: string | null | undefined, ctx: CategorizeContext) {
  if (!bankCategory || cat.source === "rule" || cat.source === "history") return cat;
  const hit = ctx.categories.find((c) => c.kind === "expense" && normalizeText(c.name) === normalizeText(bankCategory));
  return hit ? { categoryId: hit.id, source: "keyword" as CategorySource } : cat;
}
```

3. Conta do banco do extrato (para o card_cash na fatura):
```ts
function bankOf(st: ParsedStatement, banks: BankLite[]): number | null {
  return st.bank ? banks.find((b) => contains(b.name, st.bank!))?.id ?? null : null;
}
```

4. `classifyRows`: no `base`, acrescentar `pending: t.pending === true, nearDup: null,`. Logo depois do `base`, antes do `if (st.kind === "cartao")`:
```ts
    if (t.cardCash) {
      return st.kind === "cartao"
        ? { ...base, type: "expense" as Kind, kind: "card_cash" as RowKind, otherBankId: bankOf(st, banks) }
        : { ...base, type: "income" as Kind, kind: "card_cash" as RowKind, cardId: defaultCardId(st, cards, banks) };
    }
```
No ramo do cartão, trocar a sugestão e a parcela:
```ts
      const cat = withBankCategory(suggestCategory(t.description, "expense", ctx), t.bankCategory, ctx);
      if (t.installment && type === "expense") {
        // sem vencimento não dá para pôr as parcelas nas faturas certas: entra só esta, com o número na descrição
        if (!st.dueDate) return { ...base, description: `${t.description} (${t.installment.no}/${t.installment.total})`, kind: "normal", ...cat };
        return { ...base, kind: "installment", installment: t.installment, ...cat };
      }
```
No ramo da conta, a última linha vira:
```ts
    return { ...base, kind: "normal", ...withBankCategory(suggestCategory(t.description, type, ctx), type === "expense" ? t.bankCategory : null, ctx) };
```

5. `dupCandidates`: `transfer: r.kind === "transfer" || r.kind === "card_cash",`.

6. `toPayloadRows`, novo ramo antes do fim do laço:
```ts
    } else if (r.kind === "card_cash") {
      if (r.type === "income") {
        if (r.cardId === null) return { rows: [], error: "Escolha o cartão dos Pix no crédito." };
        out.push({ kind: "card_cash", amount: r.amount, date: r.date, cardId: r.cardId, bankId: null });
      } else {
        if (r.otherBankId === null) return { rows: [], error: "Escolha a conta dos Pix no crédito." };
        out.push({ kind: "card_cash", amount: r.amount, date: r.date, cardId: null, bankId: r.otherBankId });
      }
    }
```
(O tipo `ImportRowInput` ganha `card_cash` na Task 3; até lá o `tsc` acusa esse ramo. Faça a Task 3 Step 1 junto se preferir rodar o `tsc` aqui.)

7. Ciclo sugerido (função nova exportada):
```ts
/** Sugestão de fechamento e vencimento lida no print; marcada quando o cartão ainda não tem os dias. Null quando nada muda. */
export function cycleChange(
  card: { closing_day: number | null; due_day: number | null },
  cycle: { closingDay: number; dueDay: number } | null | undefined
): { closingDay: number; dueDay: number; checked: boolean } | null {
  if (!cycle) return null;
  if (card.closing_day === cycle.closingDay && card.due_day === cycle.dueDay) return null;
  return { ...cycle, checked: card.closing_day === null && card.due_day === null };
}
```

- [ ] **Step 5: rodar** o teste novo → PASS; `npm test` → todos passam (os testes antigos de `import-plan.test.mjs` montam `ImportRow` sem `pending/nearDup`: se algum quebrar por isso, acrescente `pending: false, nearDup: null` nas linhas montadas à mão do teste).

- [ ] **Step 6: commit** `feat: regras de pendente, Pix no crédito, categoria do banco e ciclo na importação`.

---

### Task 3: servidor (card_cash, ciclo e descrição nos duplicados) e rótulo da transferência com cartão

**Files:**
- Modify: `src/lib/validation/finance.ts:105-131`
- Modify: `src/lib/actions/import.ts`
- Modify: `src/components/finance/transactions-view.tsx` (função `origin`)
- Modify: `src/components/finance/transaction-sheet.tsx` (bloco `if (tx.is_transfer)`)
- Test: `scripts/claude-rules.test.mjs` (acrescentar)

**Interfaces:**
- Consumes: `toPayloadRows` com `card_cash` (Task 2).
- Produces: `importStatement({ bankId, cardId, dueDate, rows, cardCycle? })` com `cardCycle: { closingDay: number; dueDay: number } | null | undefined`; `findImportDuplicates` devolve `description` em cada `ExistingTx`.

- [ ] **Step 1: teste que falha** (acrescentar em `scripts/claude-rules.test.mjs`):

```js
import { importRowInput, importStatementInput } from "../src/lib/validation/finance.ts";

test("validação: card_cash e cardCycle", () => {
  assert.equal(importRowInput.safeParse({ kind: "card_cash", amount: 50, date: "2026-12-13", cardId: 10, bankId: null }).success, true);
  assert.equal(importRowInput.safeParse({ kind: "card_cash", amount: 50, date: "2026-12-13", cardId: null, bankId: null }).success, false);
  assert.equal(importRowInput.safeParse({ kind: "card_cash", amount: 50, date: "2026-12-13", cardId: 10, bankId: 1 }).success, false);
  const base = { bankId: null, cardId: 10, dueDate: "2027-01-12", rows: [{ kind: "normal", description: "X", amount: 1, type: "expense", date: "2026-12-01", categoryId: null, reviewed: false }] };
  assert.equal(importStatementInput.safeParse({ ...base, cardCycle: { closingDay: 5, dueDay: 12 } }).success, true);
  assert.equal(importStatementInput.safeParse({ ...base, cardCycle: { closingDay: 0, dueDay: 12 } }).success, false);
  assert.equal(importStatementInput.safeParse(base).success, true);
});
```

- [ ] **Step 2: validação** em `src/lib/validation/finance.ts`. No `discriminatedUnion` de `importRowInput`, acrescentar:
```ts
  z.object({ kind: z.literal("card_cash"), amount: importMoney, date: importDate, cardId: importId.nullable(), bankId: importId.nullable() }),
```
no `superRefine`, acrescentar:
```ts
  if (r.kind === "card_cash" && (r.cardId === null) === (r.bankId === null)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Escolha o cartão ou a conta do Pix no crédito", path: ["cardId"] });
  }
```
e em `importStatementInput`:
```ts
  cardCycle: z.object({ closingDay: z.number().int().min(1).max(31), dueDay: z.number().int().min(1).max(31) }).nullable().optional(),
```

- [ ] **Step 3: `src/lib/actions/import.ts`.**
  - `findImportDuplicates`: `select("id,amount,type,occurred_on,is_transfer,installments,installment_no,description")` e no `map` acrescentar `description: (r.description as string) ?? "",`.
  - `importStatement`: desestruturar `cardCycle` do parse. Depois de carregar `card`, aplicar o ciclo (antes dos inserts, para as parcelas já usarem os dias novos):
```ts
  if (cardCycle) {
    if (cardId === null) throw new Error("O ciclo só vale para a fatura de um cartão.");
    const { error } = await supabase
      .from("credit_cards")
      .update({ closing_day: cardCycle.closingDay, due_day: cardCycle.dueDay })
      .eq("id", cardId)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    card = { closing_day: cardCycle.closingDay, due_day: cardCycle.dueDay };
  }
```
  - No laço, trocar o `else` final por `else if (r.kind === "card_payment")` e acrescentar o ramo:
```ts
    } else if (r.kind === "card_cash") {
      // Pix no crédito: sai do cartão (entra na fatura) e entra na conta, como transferência (fora de Entrou e Saiu)
      const theCard = cardId ?? r.cardId;
      const theBank = bankId ?? r.bankId;
      if (theCard === null || theBank === null) throw new Error("Escolha o cartão e a conta do Pix no crédito.");
      if (!cardIds.has(theCard)) throw new Error("Cartão não encontrado.");
      bankName(theBank);
      const group = randomUUID();
      const t = { ...blank, description: "Pix no crédito", amount: r.amount, occurred_on: r.date, is_transfer: true, transfer_group: group };
      inserts.push({ ...t, type: "expense", bank_id: null, card_id: theCard }, { ...t, type: "income", bank_id: theBank, card_id: null });
      result.imported += 1;
      result.transfers += 1;
    }
```
  - Atualizar o comentário do `importStatement` com `card_cash: Pix no crédito, par de transferência entre o cartão e a conta`.
  - Ao terminar `updateCard` do ciclo, o `revalidate()` do fim já cobre a tela.

- [ ] **Step 4: rótulo da transferência com cartão.** Em `transactions-view.tsx`, na função `origin`:
```ts
    if (t.is_transfer) {
      const other = allTx.find((x) => x.transfer_group === t.transfer_group && x.id !== t.id);
      const name = (x: Transaction | undefined) =>
        x?.card_id ? cardLabel(cards.find((c) => c.id === x.card_id)?.name ?? "") : banks.find((b) => b.id === x?.bank_id)?.name ?? "?";
      return t.type === "expense" ? `De ${name(t)} para ${name(other)}` : `De ${name(other)} para ${name(t)}`;
    }
```
Em `transaction-sheet.tsx`, no bloco `if (tx.is_transfer)`, trocar `from`/`to` por nomes que aceitam cartão:
```ts
    const other = all.find((t) => t.transfer_group === tx.transfer_group && t.id !== tx.id);
    const nameOf = (x: typeof tx | undefined) =>
      x?.card_id ? cardLabel(cards.find((c) => c.id === x.card_id)?.name ?? "") : banks.find((b) => b.id === x?.bank_id)?.name ?? "?";
    const from = nameOf(tx.type === "expense" ? tx : other);
    const to = nameOf(tx.type === "expense" ? other : tx);
```
e no JSX usar `{from}` e `{to}` no lugar de `{from?.name ?? "?"}` e `{to?.name ?? "?"}` (importar `cardLabel` de `@/lib/finance/card-label` se o arquivo ainda não importa).

- [ ] **Step 5: rodar** `npm test` (PASS) e `npx tsc --noEmit` (sem erro).

- [ ] **Step 6: commit** `feat: servidor aceita Pix no crédito e ciclo do cartão na importação`.

---

### Task 4: janela Importar com a leitura do Claude

**Files:**
- Modify: `src/components/finance/import-modal.tsx`

**Interfaces:**
- Consumes: `parseReading` (Task 1); `ImportRow.pending/nearDup`, `cycleChange`, `findNearDuplicates`, kind `card_cash` (Task 2); `importStatement({..., cardCycle})` (Task 3).

- [ ] **Step 1: leitura em blocos.** Trocar `readStatement` por `readStatements(file): Promise<ParsedStatement[]>`: `.json` (`/\.json$/i` ou `file.type === "application/json"`) vira `parseReading(await file.text(), todayISO())`; o resto devolve `[statement]` como hoje. Estado novo:
```ts
  const [blocks, setBlocks] = useState<ParsedStatement[]>([]);
  const [blockIdx, setBlockIdx] = useState(0);
  const [doneBlocks, setDoneBlocks] = useState<number[]>([]);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [cycle, setCycle] = useState<{ closingDay: number; dueDay: number; checked: boolean } | null>(null);
```
Extrair de `handleFile` a função `openBlock(statement, ctx)` (define `st`, `rows`, cartão ou conta padrão, filtro e passo `categorize`). `handleFile` e o novo `handlePaste` chamam `loadImportContext()` uma vez, guardam o contexto num `useRef<CategorizeContext | null>` (para o "Próximo bloco"), fazem `setBlocks`, `setBlockIdx(0)`, `setDoneBlocks([])` e `openBlock(blocks[0], ctx)`. `handlePaste` usa o nome `"leitura do Claude"` em `setFileName`.

- [ ] **Step 2: passo de envio.** Abaixo da área de arrastar: o texto de apoio vira "Fatura ou extrato em PDF do Bradesco e do Inter, OFX e CSV de qualquer banco, ou a leitura do Claude dos seus prints."; chips `.pdf .ofx .csv .json`; `accept=".pdf,.ofx,.ofc,.csv,.txt,.json"`. Botão de vidro "Colar leitura do Claude" (ícone `ClipboardPaste` do lucide) abre um `textarea` (`rows={8}`, `className="w-full max-w-md rounded-xl border border-white/15 bg-white/5 p-3 font-mono text-xs text-white placeholder:text-white/40"`, placeholder `Cole aqui o texto que o Claude devolveu`) com o botão "Ler" (desabilitado sem texto ou lendo). Erro do `parseReading` aparece na caixa de erro que já existe.

- [ ] **Step 3: chips dos blocos.** Com `blocks.length > 1`, acima do resumo, uma fileira de chips (`PillTabs` não serve porque não deve trocar de bloco no meio da revisão): cada chip mostra `LAYOUT_LABEL[b.layout]` e `· N lançamentos`; o atual em branco (`bg-white text-[#0B1220]`), os importados com `Check` e opacidade, os outros `bg-white/10`. Clicar num bloco não importado troca para ele (`openBlock`), avisando nada: a revisão dele recomeça.

- [ ] **Step 4: linhas.**
  - `badges`: depois do `duplicate`, `if (r.nearDup !== null) out.push({ label: `Possível duplicado (${formatBRL(r.nearDup)})`, tone: "warn" });`; `if (r.kind === "card_cash") return [...out, { label: "Pix no crédito", tone: "info" }];`; `if (r.pending) out.push({ label: "Pendente", tone: "warn" });` antes dos selos de categoria.
  - Coluna da direita: `r.kind === "card_cash"` mostra `SelectMenu` de cartão (quando `r.type === "income"`, extrato da conta, placeholder "De qual cartão?", opções `cards`) ou de conta (fatura, placeholder "Para qual conta?", opções `banks` com rótulo `Para ${b.name}`), atualizando `cardId` ou `otherBankId`.
  - Filtro "Já existem" conta também as linhas com `nearDup !== null` (`dupCount` e o filtro `dup` usam `r.duplicate || r.nearDup !== null`).

- [ ] **Step 5: duplicados parecidos.** No `.then` do efeito de duplicados, depois do `findDuplicateIds`:
```ts
          // só na fatura: é lá que a compra pendente volta confirmada com outro valor
          const near = findNearDuplicates(
            st.kind !== "cartao" ? [] : prev.filter((r) => r.kind === "normal").map((r) => ({ id: r.id, amount: r.amount, type: r.type, date: r.date, description: r.description })),
            existing,
            dup
          );
          return prev.map((r) => {
            const d = dup.has(r.id);
            const n = near.get(r.id) ?? null;
            if (d === r.duplicate && n === r.nearDup) return r;
            return { ...r, duplicate: d, nearDup: n, skip: d || n !== null || r.kind === "invoice_payment" };
          });
```
e na limpeza do início do efeito, zerar também `nearDup` (`r.duplicate || r.nearDup !== null` vira `{ ...r, duplicate: false, nearDup: null, skip: r.kind === "invoice_payment" }`). No `plan` do efeito, usar o ciclo marcado quando houver: `const base = cards.find(...)`; `const card = base && cycle?.checked ? { ...base, closing_day: cycle.closingDay, due_day: cycle.dueDay } : base;` e pôr `cycle` nas dependências.

- [ ] **Step 6: ciclo do cartão.** `useEffect` em `[st, cardId, cards]`: `setCycle(st?.kind === "cartao" && cardId !== null ? cycleChange(cards.find((c) => c.id === cardId)!, st.cycle) : null)`. Com `cycle`, abaixo do seletor de cartão, uma linha com `GlassCheckbox` e o texto `Atualizar ${cardLabel(nome)}: fecha dia ${cycle.closingDay}, vence dia ${cycle.dueDay}` (e, quando o cartão já tem outros dias, ` (hoje fecha dia X, vence dia Y)`). `handleImport` envia `cardCycle: cycle?.checked ? { closingDay: cycle.closingDay, dueDay: cycle.dueDay } : null`.

- [ ] **Step 7: próximo bloco.** No passo `done`, quando houver bloco não importado (`blocks.findIndex((_, i) => i !== blockIdx && !doneBlocks.includes(i))`), o rodapé ganha o primário "Próximo bloco" (o "Ver para revisar" passa a secundário). Ao importar com sucesso, `setDoneBlocks((d) => [...d, blockIdx])`. "Próximo bloco" chama `openBlock(blocks[next], ctxRef.current!)` e `setBlockIdx(next)`. O botão "Trocar arquivo" também limpa `blocks`.

- [ ] **Step 8: conferir** `npx tsc --noEmit`, `npm test`, `rg "—|–" src` (nada novo) e commit `feat: colar a leitura do Claude na janela Importar`.

---

### Task 5: instruções do Claude (Projeto e comando)

**Files:**
- Create: `docs/importacao/leitura-claude.md`
- Create: `.claude/skills/importar-prints/SKILL.md`

- [ ] **Step 1: `docs/importacao/leitura-claude.md`**, em português e sem travessões, com estas seções e conteúdo:
  1. **Como usar** (2 linhas): no app do Claude, criar o Projeto "Zênite: leitura de extratos" e colar a seção "Instruções" nas instruções do Projeto; depois, em cada conversa, mandar os prints e copiar a resposta para Finanças > Importar > Colar leitura do Claude.
  2. **Instruções** (o texto a colar), dizendo:
     - Você lê prints dos apps do Inter e do Bradesco (conta e cartão) e responde só com um bloco de código JSON no formato abaixo, sem comentário.
     - O formato completo do spec (`zenite: 1`, `blocos`, campos de bloco e de lançamento), com um exemplo de cada tela, valores inventados.
     - Como reconhecer cada tela (os sinais da seção "As quatro telas" do spec).
     - Regras: um bloco por tela (prints da mesma tela, mesmo que sobrepostos, viram um bloco só e nenhuma linha se repete: a mesma data, descrição e valor que aparece em dois prints conta uma vez; duas compras iguais no mesmo dia só se aparecem duas vezes no mesmo print); datas como aparecem (`DD/MM` quando a tela não mostra o ano); sinal do valor (na conta, débito negativo e crédito positivo; no cartão, compra negativa e estorno ou pagamento positivo, inclusive no Bradesco, que mostra a compra sem sinal); descrição juntando as linhas do lançamento no Bradesco ("Pix Recebido Rem: NOME"), sem o número do documento; `pendente: true` para "PENDING"; `parcela` de "Parcela 2/6"; `categoria_banco` com a categoria que o Inter mostra; `tipo: "pix_credito"` só no valor principal do Pix no crédito ("Crédito liberado / Pix No Crédito" na conta, e no cartão a cobrança do valor emprestado), nunca nos juros ou no IOF; "SALDO ANTERIOR" não entra; o pagamento da fatura anterior dentro da fatura entra normalmente; `fatura` com vencimento, melhor dia de compra e total quando a tela mostrar; `saldos` com o saldo de cada dia mostrado; nunca inventar o que não dá para ler: se um valor estiver cortado, deixe a linha de fora e avise numa linha antes do bloco de código.
  3. **Correções** (lista vazia com a data de hoje: "15/12/2026: primeira versão").

- [ ] **Step 2: `.claude/skills/importar-prints/SKILL.md`:**
```markdown
---
name: importar-prints
description: Lê prints (ou, a partir da Onda 33, gravação de tela) dos apps do Inter e do Bradesco e gera o arquivo de leitura do Zênite para a janela Importar. Use quando o Pedro pedir para ler prints de extrato ou fatura.
---

# Importar prints

1. Pasta dos prints: a que o Pedro disser, ou `C:\Users\pedro\Zenite-importar\` (fora do repositório). Nunca copie prints ou leituras para dentro do projeto.
2. Leia `docs/importacao/leitura-claude.md` e siga a seção "Instruções" à risca.
3. Abra cada imagem da pasta (Read), agrupe por tela e monte a leitura.
4. Grave `leitura-AAAA-MM-DD-HHMM.json` na mesma pasta dos prints, só com o JSON.
5. Mostre um resumo por bloco (tela, período, quantidade de lançamentos, total quando for fatura) e o que não deu para ler.
6. Nunca importe, nunca grave no banco e nunca abra a janela Importar: quem importa e confere é o Pedro.
7. Se o Pedro apontar um erro de leitura, corrija a regra em `docs/importacao/leitura-claude.md` (seção Correções, com a data) e lembre que ele precisa atualizar as instruções do Projeto no app do Claude.
```

- [ ] **Step 3:** `rg "—|–" docs/importacao .claude/skills/importar-prints` sem resultado; commit `docs: instruções da leitura de prints pelo Claude`.

---

### Task 6: conferência, HANDOFF e nota

- [ ] **Step 1:** `npm test`, `npx tsc --noEmit` e `npm run build` (EXIT 0); `rg "—|–" src` só com o que já existia.
- [ ] **Step 2:** no app (`preview_start` "zenite"), Finanças > Importar > Colar leitura do Claude com um texto inventado de 2 blocos (Inter conta com Pix no crédito e Inter cartão com pendente, parcela e `fatura` com melhor dia 06/01 e vencimento 12/01). Conferir: chips dos blocos, selos Pix no crédito, Pendente, Parcela, a sugestão "Atualizar Cartão Inter: fecha dia 5, vence dia 12" e, no celular (375px), que nada estoura. **Não clicar em Importar** (o cartão e as contas são reais).
- [ ] **Step 3:** com os prints reais do Pedro: gerar a leitura pelo comando `importar-prints` (prints numa pasta fora do repositório), colar na janela e conferir a revisão sem importar. Anotar o que a leitura errou e corrigir `leitura-claude.md`.
- [ ] **Step 4:** HANDOFF (seção 3.37, Onda 31, data e estado atual) e nota `D:\SegundoCerebro\Projetos\Zênite.md` (histórico com data). Commit `docs: Onda 31 no HANDOFF`.
- [ ] **Step 5:** pedir ao Pedro o OK para mesclar e enviar. Sem OK, nada de merge ou push.
