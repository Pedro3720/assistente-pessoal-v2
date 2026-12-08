# Onda 25: Finanças repensada (plano de implementação)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refazer Finanças com a lógica nova (fatura só conta a compra, revisão com regras, contas a pagar num cadastro só, categorias sem repetição, sem orçamento) e as telas no vidro, em 4 abas.

**Architecture:** Três migrações SQL (o dono roda no SQL Editor), funções puras novas em `src/lib/finance/` (texto, regras, contas a pagar, estado da fatura), dados em `src/lib/data/`, Server Actions em `src/lib/actions/` e telas novas em `src/components/finance/` montadas com as peças de `src/components/immersive/`. A página `src/app/(app)/financas/page.tsx` é reescrita com as abas `resumo`, `lancamentos`, `contas` e `proximos`.

**Tech Stack:** Next.js 16 (App Router, Server Components lêem, Server Actions mutam), React 19, TypeScript strict, Tailwind v4, Supabase (RLS `own_rows`), Zod, vaul, motion/react, lucide-react, sonner.

**Spec:** `docs/superpowers/specs/2026-12-07-onda25-financas-design.md`. **Exemplo aprovado (Resumo A):** `D:\Projetos\Zenite\testes-design\imersivo\financas.html`.

## Global Constraints

- Branch `onda25-financas`. Commit com `git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit`, mensagem terminando com linha em branco e `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Sem push, sem `--no-verify`.
- Verificação de cada task: `npm run build` sem erro de tipo (não há framework de testes; `npm run lint` está quebrado por bug antigo, ignore).
- Nunca use travessão (U+2014) nem meia-risca (U+2013) em texto visível. Varredura: `rg "\x{2014}|\x{2013}" src` não pode mostrar texto novo.
- Texto de UI em pt-BR. Dinheiro sempre por `formatBRL`/`parseBRL` (`src/lib/money.ts`); datas por `src/lib/dates.ts` (`todayISO`, `monthBounds`, `shiftMonth`, `monthLabel`, `formatDateBR`).
- Visual: só as peças de `@/components/immersive` (`PageHero`, `HeroAction`, `HERO_GLASS`, `HERO_SOLID`, `StatStrip`, `StatCard`, `GlassCard`, `PillTabs`, `ListRow`, `DateTile`, `SearchField`, `GLASS_FIELD`, `GlassSheet`, `SheetFooter`, `useSheetClose`, `useConfirm`, `GlassEmpty`). Nada de tema claro nas telas tocadas: `bg-card`, `bg-popover`, `bg-muted`, `bg-accent`, `bg-primary`, `border-border`, `text-muted-foreground`, `text-primary`.
- Rótulos de campo: `text-sm font-medium text-white/85`. Confirmações por `useConfirm()`, nunca `confirm()` do navegador.
- "Só a compra conta": despesa do mês, gastos por categoria e "Saiu" excluem `is_transfer` **e** `is_card_payment`. O cálculo da fatura (`src/lib/finance/invoice.ts`) não muda.
- Não rode servidor de desenvolvimento nem abra navegador nas tasks: a conferência visual é do controlador.
- Antes de editar um arquivo, leia o arquivo real; números de linha do plano podem estar defasados.

## Estrutura de arquivos

| Arquivo | Papel |
|---|---|
| `supabase/migrations/20260701000023_categories_dedupe.sql` | Junta categorias repetidas, coluna `name_key` e índice único |
| `supabase/migrations/20260701000024_review_rules.sql` | `transactions.reviewed` e tabela `category_rules` |
| `supabase/migrations/20260701000025_bills.sql` | `bills`, `bill_payments` e cópia de `subscriptions` e `planned_items` |
| `src/types/finance.ts` | Tipos novos (`Bill`, `BillPayment`, `BillOccurrence`, `CategoryRule`, `RecurringCandidate`), `reviewed` em `Transaction` |
| `src/lib/validation/finance.ts` | `billInput`, `rulePatternInput`, `periodParam`; sai `subscriptionInput`, `plannedItemInput`, `monthly_limit` |
| `src/lib/finance/text.ts` | `normalizeText`, `words` |
| `src/lib/finance/rules.ts` | `matchRule`, `suggestPattern` |
| `src/lib/finance/bills.ts` | `occurrenceDate`, `daysBetween`, `occurrenceStatus`, `billOccurrences`, `invoiceOccurrence`, `isPaymentCandidate` |
| `src/lib/finance/invoice-status.ts` | `invoiceStatus` (saiu de `card-detail.tsx`) |
| `src/lib/finance/category-totals.ts` | `categoryTotals` (barras do Resumo) |
| `src/lib/finance/bill-link.ts` | `autoLinkBills` (server-only) |
| `src/lib/data/finance.ts` | Despesa sem pagamento de fatura; sai série mensal, assinaturas e planejamento; entra `getRecurringCandidates` |
| `src/lib/data/review.ts` | `getPendingReview`, `getCategoryRules` |
| `src/lib/data/bills.ts` | `getBillsMonth` |
| `src/lib/actions/finance.ts` | Categorias sem limite e sem repetição; `createTransaction`/`bulkCreateTransactions` com regras, `reviewed` e pago automático; saem assinaturas e planejamento |
| `src/lib/actions/review.ts` | `reviewTransaction`, `markReviewed`, `deleteCategoryRule` |
| `src/lib/actions/bills.ts` | `createBill`, `updateBill`, `deleteBill`, `findBillCandidates`, `payBill`, `unpayBill` |
| `src/lib/pluggy/sync.ts` | Regras, `reviewed: false` e pago automático na sincronização |
| `src/app/(app)/financas/page.tsx` | Reescrita: 4 abas |
| `src/components/finance/finance-header.tsx` | Topo: título, mês, ações, `?new=1` |
| `src/components/finance/finance-tabs.tsx` | Abas por URL |
| `src/components/finance/summary-view.tsx` | Aba Resumo |
| `src/components/finance/transactions-view.tsx` | Aba Lançamentos |
| `src/components/finance/transaction-sheet.tsx` | Janela do lançamento (ver, revisar, regra) |
| `src/components/finance/transaction-form-sheet.tsx` | Novo e editar lançamento (4 tipos) |
| `src/components/finance/accounts-view.tsx` | Aba Contas e cartões |
| `src/components/finance/account-sheet.tsx` | Janela da conta e formulário de conta |
| `src/components/finance/card-sheet.tsx` | Janela grande do cartão |
| `src/components/finance/pay-invoice-sheet.tsx` | Pagar fatura |
| `src/components/finance/upcoming-view.tsx` | Aba Próximos |
| `src/components/finance/bill-form-sheet.tsx` | Nova e editar conta a pagar ou receber |
| `src/components/finance/pay-bill-sheet.tsx` | Paguei / Recebi |
| `src/components/finance/categories-rules-sheet.tsx` | Categorias e regras |

---

### Task 1: Migrações

**Files:**
- Create: `supabase/migrations/20260701000023_categories_dedupe.sql`
- Create: `supabase/migrations/20260701000024_review_rules.sql`
- Create: `supabase/migrations/20260701000025_bills.sql`

**Interfaces:**
- Produces (banco): `categories.name_key` (gerada, `lower(btrim(name))`) com único `(user_id, kind, name_key)`; `transactions.reviewed boolean not null default true`; tabela `category_rules(id, user_id, pattern, category_id, created_at)` com único `(user_id, pattern)` (o app grava `pattern` já normalizado); tabela `bills(id, user_id, description, amount, type, category_id, bank_id, card_id, repeat, due_date, active, legacy_source, created_at, updated_at)`; tabela `bill_payments(id, user_id, bill_id, period, transaction_id, auto, created_at)` com único `(bill_id, period)`.

- [ ] **Step 1: `20260701000023_categories_dedupe.sql`**

```sql
-- Onda 25: junta as categorias repetidas (mesmo usuário, tipo e nome) e impede novas repetições.
-- A repetição veio de uma corrida em ensureDefaultCategories (contava e inseria sem trava).
-- Fica a categoria com ícone do catálogo (nome em minúsculas e hífens) e, no empate, a de menor id.
begin;

create temporary table cat_map on commit drop as
select id, keep_id from (
  select id,
         first_value(id) over (
           partition by user_id, kind, lower(btrim(name))
           order by (icon ~ '^[a-z0-9-]+$') desc, id
         ) as keep_id
  from public.categories
) r
where id <> keep_id;

update public.transactions   t set category_id = m.keep_id from cat_map m where t.category_id = m.id;
update public.subscriptions  s set category_id = m.keep_id from cat_map m where s.category_id = m.id;
update public.planned_items  p set category_id = m.keep_id from cat_map m where p.category_id = m.id;

delete from public.categories c using cat_map m where c.id = m.id;

alter table public.categories
  add column if not exists name_key text generated always as (lower(btrim(name))) stored;

create unique index if not exists categories_user_kind_name_key
  on public.categories (user_id, kind, name_key);

commit;

notify pgrst, 'reload schema';
```

- [ ] **Step 2: `20260701000024_review_rules.sql`**

```sql
-- Onda 25: revisão dos lançamentos que chegam sozinhos e regras de categoria.
alter table public.transactions add column if not exists reviewed boolean not null default true;

-- o que hoje está na fila "para categorizar" vira "para revisar"
update public.transactions
   set reviewed = false
 where source in ('pluggy', 'ofx') and category_id is null;

create index if not exists transactions_user_pending_review_idx
  on public.transactions (user_id, occurred_on desc)
  where reviewed = false;

create table if not exists public.category_rules (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  -- já normalizado pelo app (minúsculas, sem acento, só letras, números e espaço)
  pattern     text not null check (char_length(pattern) between 2 and 60),
  category_id bigint not null references public.categories(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (user_id, pattern)
);

alter table public.category_rules enable row level security;
drop policy if exists "own_rows" on public.category_rules;
create policy "own_rows" on public.category_rules for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

notify pgrst, 'reload schema';
```

- [ ] **Step 3: `20260701000025_bills.sql`**

```sql
-- Onda 25: contas a pagar e receber num cadastro só (substitui subscriptions e planned_items,
-- que ficam no banco sem uso). legacy_source torna a cópia idempotente (rodar duas vezes não duplica).
create table if not exists public.bills (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references auth.users(id) on delete cascade,
  description   text not null,
  amount        numeric(12,2) not null default 0 check (amount >= 0),
  type          text not null check (type in ('income','expense')),
  category_id   bigint references public.categories(id) on delete set null,
  bank_id       bigint references public.banks(id) on delete set null,
  card_id       bigint references public.credit_cards(id) on delete set null,
  repeat        text not null default 'monthly' check (repeat in ('once','monthly','yearly')),
  due_date      date not null default current_date,
  active        boolean not null default true,
  legacy_source text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists bills_user_idx on public.bills (user_id, active);
create unique index if not exists bills_legacy_source_idx on public.bills (legacy_source) where legacy_source is not null;
drop trigger if exists bills_set_updated_at on public.bills;
create trigger bills_set_updated_at before update on public.bills
  for each row execute function public.set_updated_at();
alter table public.bills enable row level security;
drop policy if exists "own_rows" on public.bills;
create policy "own_rows" on public.bills for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.bill_payments (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references auth.users(id) on delete cascade,
  bill_id        bigint not null references public.bills(id) on delete cascade,
  period         date not null,
  transaction_id bigint references public.transactions(id) on delete set null,
  auto           boolean not null default false,
  created_at     timestamptz not null default now(),
  unique (bill_id, period)
);
create index if not exists bill_payments_user_period_idx on public.bill_payments (user_id, period);
alter table public.bill_payments enable row level security;
drop policy if exists "own_rows" on public.bill_payments;
create policy "own_rows" on public.bill_payments for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- assinaturas viram contas mensais a partir do mês atual, no dia de cobrança (dia 31 vira o último dia)
insert into public.bills (user_id, description, amount, type, category_id, bank_id, card_id, repeat, due_date, active, legacy_source)
select s.user_id, s.name, s.amount, 'expense', s.category_id, s.bank_id, s.card_id, 'monthly',
       make_date(
         extract(year from current_date)::int,
         extract(month from current_date)::int,
         least(coalesce(s.billing_day, 1),
               extract(day from (date_trunc('month', current_date) + interval '1 month - 1 day'))::int)
       ),
       s.active, 'subscription:' || s.id
  from public.subscriptions s
on conflict (legacy_source) where legacy_source is not null do nothing;

-- agendadas viram contas de uma vez; as realizadas ganham o pagamento ligado ao lançamento
insert into public.bills (user_id, description, amount, type, category_id, bank_id, card_id, repeat, due_date, active, legacy_source)
select p.user_id, p.description, p.amount, p.type, p.category_id, p.bank_id, p.card_id, 'once', p.due_date, true, 'planned:' || p.id
  from public.planned_items p
on conflict (legacy_source) where legacy_source is not null do nothing;

insert into public.bill_payments (user_id, bill_id, period, transaction_id, auto)
select p.user_id, b.id, p.due_date, p.transaction_id, false
  from public.planned_items p
  join public.bills b on b.legacy_source = 'planned:' || p.id
 where p.transaction_id is not null
on conflict (bill_id, period) do nothing;

notify pgrst, 'reload schema';
```

- [ ] **Step 4: Conferir e commitar.** Releia os três arquivos procurando erro de sintaxe (vírgula, parêntese). Não rode nada no banco: quem roda é o dono, com o OK dele, depois desta task (o controlador pede).

```bash
git add supabase/migrations/20260701000023_categories_dedupe.sql supabase/migrations/20260701000024_review_rules.sql supabase/migrations/20260701000025_bills.sql
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): migracoes da Onda 25 (categorias, revisao e regras, contas a pagar)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Tipos, validação e funções puras

**Files:**
- Modify: `src/types/finance.ts`
- Modify: `src/lib/validation/finance.ts`
- Create: `src/lib/finance/text.ts`, `src/lib/finance/rules.ts`, `src/lib/finance/bills.ts`, `src/lib/finance/invoice-status.ts`, `src/lib/finance/category-totals.ts`

**Interfaces:**
- Consumes: `monthBounds` de `@/lib/dates`; `CardWithInvoice`, `Transaction`, `Category` de `@/types/finance`.
- Produces: os tipos e funções abaixo, com estas assinaturas exatas (as tasks seguintes usam):
  - `normalizeText(s: string): string`, `words(s: string, min?: number): string[]`
  - `matchRule(description: string, rules: Pick<CategoryRule, "pattern" | "category_id">[]): number | null`, `suggestPattern(description: string): string`
  - `occurrenceDate(bill: Pick<Bill, "repeat" | "due_date" | "active">, year: number, month: number): string | null`
  - `daysBetween(a: string, b: string): number` (b menos a, em dias)
  - `occurrenceStatus(date: string, paid: boolean, today: string): OccurrenceStatus`
  - `billOccurrences(bills: Bill[], payments: BillPayment[], year: number, month: number, today: string): BillOccurrence[]`
  - `invoiceOccurrence(card: CardWithInvoice, paid: boolean, today: string): BillOccurrence | null`
  - `isPaymentCandidate(occ: { description: string; amount: number; type: TxType; date: string }, t: TxForMatch): boolean`
  - `invoiceStatus(card: CardWithInvoice, payments: Transaction[], today?: string): { estado: InvoiceEstado; pago: number; vencimento: string | null }`
  - `categoryTotals(transactions: Transaction[], categories: Category[]): CategoryTotal[]`

- [ ] **Step 1: Tipos.** Em `src/types/finance.ts`:
  - em `Transaction`, depois de `source`, acrescente:
    ```ts
    /** false enquanto o lançamento que chegou sozinho (Open Finance, OFX) espera revisão */
    reviewed: boolean;
    ```
  - renomeie `SubscriptionCandidate` para `RecurringCandidate` (mesmos campos) e troque o nome onde ele é usado (`rg "SubscriptionCandidate" src`). `Subscription`, `PlannedItem` e `PlanSuggestion` ficam por enquanto: saem na Task 4, junto com as telas que os usam.
  - no fim do arquivo, acrescente:
    ```ts
    export type BillRepeat = "once" | "monthly" | "yearly";

    /** Conta a pagar ou receber (Próximos). Substitui assinaturas e agendadas. */
    export interface Bill {
      id: number;
      description: string;
      amount: number;
      type: TxType;
      category_id: number | null;
      bank_id: number | null;
      card_id: number | null;
      repeat: BillRepeat;
      /** data da primeira ocorrência; o dia (e o mês, se anual) definem as seguintes */
      due_date: string;
      active: boolean;
    }

    export interface BillPayment {
      id: number;
      bill_id: number;
      /** data da ocorrência paga (YYYY-MM-DD) */
      period: string;
      transaction_id: number | null;
      /** true quando o app ligou sozinho ao lançamento */
      auto: boolean;
    }

    export interface CategoryRule {
      id: number;
      /** texto já normalizado (ver normalizeText) */
      pattern: string;
      category_id: number;
    }

    export type OccurrenceStatus = "paid" | "late" | "soon" | "open";

    /** Uma linha de Próximos: ocorrência de uma conta cadastrada ou a fatura de um cartão. */
    export interface BillOccurrence {
      key: string;
      kind: "bill" | "invoice";
      bill_id: number | null;
      card_id: number | null;
      description: string;
      amount: number;
      type: TxType;
      date: string;
      repeat: BillRepeat | "invoice";
      category_id: number | null;
      bank_id: number | null;
      status: OccurrenceStatus;
      payment: BillPayment | null;
    }
    ```
  - Onde o código monta um objeto `Transaction` à mão e o build reclamar de `reviewed`, acrescente `reviewed: true`.

- [ ] **Step 2: Validação.** Em `src/lib/validation/finance.ts`:
  - em `categoryInput`, remova o campo `monthly_limit` (sem orçamento).
  - mantenha `subscriptionInput` e `plannedItemInput` por enquanto (saem na Task 4, junto com as actions que os usam).
  - acrescente:
    ```ts
    const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");

    export const billInput = z.object({
      description: z.string().trim().min(1, "Descrição obrigatória").max(120),
      amount: z.number().positive("O valor deve ser maior que zero").max(9999999999.99),
      type: txTypeSchema,
      category_id: z.number().int().nullable().default(null),
      bank_id: z.number().int().nullable().default(null),
      card_id: z.number().int().nullable().default(null),
      repeat: z.enum(["once", "monthly", "yearly"]).default("monthly"),
      due_date: isoDate,
      active: z.boolean().default(true),
    });
    export type BillInput = z.infer<typeof billInput>;

    /** Texto de regra digitado pelo usuário (normalizado depois por normalizeText). */
    export const rulePatternInput = z.string().trim().min(2, "Texto da regra muito curto").max(60);

    export const periodParam = isoDate;
    ```
  - Quem chamava `createCategory`/`updateCategory` com `monthly_limit` (`category-manager.tsx`, `category-select.tsx`) passa a dar erro de tipo: remova só o campo `monthly_limit` dessas chamadas (o resto da tela muda na Task 9).

- [ ] **Step 3: `src/lib/finance/text.ts`**

```ts
/**
 * Texto comparável: minúsculas, sem acento, só letras e números separados por um espaço.
 * Base das regras de categoria e da busca de pagamento de contas.
 */
export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Palavras com pelo menos `min` letras, sem as que são só número. */
export function words(s: string, min = 3): string[] {
  return normalizeText(s)
    .split(" ")
    .filter((w) => w.length >= min && !/^\d+$/.test(w));
}
```

- [ ] **Step 4: `src/lib/finance/rules.ts`**

```ts
import { normalizeText } from "./text";
import type { CategoryRule } from "@/types/finance";

/**
 * Categoria da regra que bate com a descrição, ou null. Uma regra bate quando o texto dela aparece
 * no começo de uma palavra da descrição ("ifood" bate em "IFOOD *BURGER"). Havendo mais de uma,
 * vale a de texto mais longo (a mais específica).
 */
export function matchRule(
  description: string,
  rules: Pick<CategoryRule, "pattern" | "category_id">[]
): number | null {
  const d = ` ${normalizeText(description)}`;
  let best: { len: number; category: number } | null = null;
  for (const r of rules) {
    const p = normalizeText(r.pattern);
    if (p.length < 2 || !d.includes(` ${p}`)) continue;
    if (!best || p.length > best.len) best = { len: p.length, category: r.category_id };
  }
  return best?.category ?? null;
}

/** Texto sugerido para uma regra nova: as duas primeiras palavras da descrição, sem números. */
export function suggestPattern(description: string): string {
  return normalizeText(description)
    .split(" ")
    .filter((w) => w.length >= 2 && !/^\d+$/.test(w))
    .slice(0, 2)
    .join(" ");
}
```

- [ ] **Step 5: `src/lib/finance/bills.ts`**

```ts
import { monthBounds } from "@/lib/dates";
import { words } from "./text";
import type {
  Bill,
  BillOccurrence,
  BillPayment,
  CardWithInvoice,
  OccurrenceStatus,
  Transaction,
  TxType,
} from "@/types/finance";

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => Number(monthBounds(y, m).end.slice(8, 10));

/**
 * Data da ocorrência da conta no mês, ou null se ela não cai nesse mês.
 * once: só no mês de due_date. monthly: todo mês a partir de due_date, no mesmo dia (31 vira o
 * último dia do mês). yearly: no mês de due_date, a partir do ano dele. Pausada (active false) não
 * gera ocorrência, exceto "once", que é um compromisso único.
 */
export function occurrenceDate(
  bill: Pick<Bill, "repeat" | "due_date" | "active">,
  year: number,
  month: number
): string | null {
  const [by, bm, bd] = bill.due_date.split("-").map(Number);
  if (bill.repeat === "once") return by === year && bm === month ? bill.due_date : null;
  if (!bill.active) return null;
  if (year * 12 + month < by * 12 + bm) return null;
  if (bill.repeat === "yearly" && bm !== month) return null;
  return `${year}-${pad(month)}-${pad(Math.min(bd, lastDay(year, month)))}`;
}

/** Dias de a até b (positivo quando b é depois). Datas YYYY-MM-DD, sem fuso. */
export function daysBetween(a: string, b: string): number {
  const toUTC = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUTC(b) - toUTC(a)) / 86_400_000);
}

/** Pago, atrasado (antes de hoje), vence logo (hoje até 3 dias) ou a vencer. */
export function occurrenceStatus(date: string, paid: boolean, today: string): OccurrenceStatus {
  if (paid) return "paid";
  if (date < today) return "late";
  if (daysBetween(today, date) <= 3) return "soon";
  return "open";
}

/** Ocorrências das contas cadastradas no mês, já com o pagamento (se houver) e o estado. */
export function billOccurrences(
  bills: Bill[],
  payments: BillPayment[],
  year: number,
  month: number,
  today: string
): BillOccurrence[] {
  const out: BillOccurrence[] = [];
  for (const b of bills) {
    const date = occurrenceDate(b, year, month);
    if (!date) continue;
    const payment = payments.find((p) => p.bill_id === b.id && p.period === date) ?? null;
    out.push({
      key: `bill-${b.id}-${date}`,
      kind: "bill",
      bill_id: b.id,
      card_id: b.card_id,
      description: b.description,
      amount: Number(b.amount),
      type: b.type,
      date,
      repeat: b.repeat,
      category_id: b.category_id,
      bank_id: b.bank_id,
      status: occurrenceStatus(date, !!payment, today),
      payment,
    });
  }
  return out;
}

/** A fatura do cartão que vence no mês visto, como linha de Próximos. Null sem vencimento ou sem valor. */
export function invoiceOccurrence(
  card: CardWithInvoice,
  paid: boolean,
  today: string
): BillOccurrence | null {
  if (!card.cycle_due || card.fatura_mes <= 0) return null;
  return {
    key: `invoice-${card.id}`,
    kind: "invoice",
    bill_id: null,
    card_id: card.id,
    description: `Fatura ${card.name}`,
    amount: card.fatura_mes,
    type: "expense",
    date: card.cycle_due,
    repeat: "invoice",
    category_id: null,
    bank_id: card.bank_id,
    status: occurrenceStatus(card.cycle_due, paid, today),
    payment: null,
  };
}

export type TxForMatch = Pick<
  Transaction,
  "id" | "description" | "amount" | "type" | "occurred_on" | "is_transfer" | "is_card_payment"
>;

/**
 * O lançamento pode ser o pagamento desta ocorrência? Mesmo tipo, não é transferência nem
 * pagamento de fatura, valor até 10% diferente, data até 7 dias de distância e pelo menos uma
 * palavra de 3+ letras em comum (sem acento).
 */
export function isPaymentCandidate(
  occ: { description: string; amount: number; type: TxType; date: string },
  t: TxForMatch
): boolean {
  if (t.type !== occ.type || t.is_transfer || t.is_card_payment) return false;
  if (Math.abs(Number(t.amount) - occ.amount) > occ.amount * 0.1) return false;
  if (Math.abs(daysBetween(occ.date, t.occurred_on)) > 7) return false;
  const occWords = new Set(words(occ.description));
  return words(t.description).some((w) => occWords.has(w));
}
```

- [ ] **Step 6: `src/lib/finance/invoice-status.ts`.** Mova para cá a função `invoiceStatus` e o tipo `Estado` de `src/components/finance/card-detail.tsx`, exportando os dois, com `today` opcional (padrão `todayISO()`), sem mudar a lógica:

```ts
import { todayISO } from "@/lib/dates";
import type { CardWithInvoice, Transaction } from "@/types/finance";

export type InvoiceEstado = "aberta" | "fechada" | "paga" | "vazia";

/**
 * Estado da fatura em foco, sem campo novo no banco (regra da Onda 19, ver o comentário original):
 * vazia sem valor; aberta sem ciclo ou antes do fechamento; paga quando os pagamentos
 * (is_card_payment) entre o fechamento e o vencimento somam a fatura; fechada no resto.
 * `payments` já vem filtrado por cartão.
 */
export function invoiceStatus(
  card: CardWithInvoice,
  payments: Transaction[],
  today: string = todayISO()
): { estado: InvoiceEstado; pago: number; vencimento: string | null } {
  const { cycle_end: cycleEnd, cycle_due: vencimento } = card;
  if (card.fatura_mes <= 0) return { estado: "vazia", pago: 0, vencimento: vencimento ?? null };
  if (!cycleEnd || !vencimento) return { estado: "aberta", pago: 0, vencimento: null };
  if (today < cycleEnd) return { estado: "aberta", pago: 0, vencimento };
  const noCiclo = payments.filter((t) => t.occurred_on >= cycleEnd && t.occurred_on <= vencimento);
  const pago = noCiclo.reduce((s, t) => s + Number(t.amount), 0);
  if (noCiclo.length > 0 && pago >= card.fatura_mes) return { estado: "paga", pago, vencimento };
  return { estado: "fechada", pago, vencimento };
}
```
  Em `card-detail.tsx`, apague a função e o tipo locais e importe `invoiceStatus` e `InvoiceEstado` (troque `Estado` por `InvoiceEstado` nos `Record`). O arquivo sai na Task 7; aqui só não pode quebrar.

- [ ] **Step 7: `src/lib/finance/category-totals.ts`**

```ts
import type { Category, Transaction } from "@/types/finance";

export type CategoryTotal = {
  key: string;
  name: string;
  icon: string;
  total: number;
  /** fração do total de saídas (0 a 1) */
  share: number;
  color: string;
};

/** Cores por posição (maior gasto primeiro); "Sem categoria" fica cinza. */
const PALETTE = ["#f97316", "#3b82f6", "#ec4899", "#10b981", "#8b5cf6", "#eab308", "#14b8a6", "#ef4444"];

/**
 * Gastos do mês por categoria, do maior para o menor. Só a compra conta: ficam de fora
 * transferência e pagamento de fatura (Onda 25), igual a "Saiu" e a totals.expense.
 */
export function categoryTotals(transactions: Transaction[], categories: Category[]): CategoryTotal[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const sums = new Map<string, { name: string; icon: string; total: number }>();
  let all = 0;
  for (const t of transactions) {
    if (t.type !== "expense" || t.is_transfer || t.is_card_payment) continue;
    const cat = t.category_id != null ? byId.get(t.category_id) : undefined;
    const key = cat ? String(cat.id) : "none";
    const prev = sums.get(key) ?? { name: cat?.name ?? "Sem categoria", icon: cat?.icon ?? "tag", total: 0 };
    prev.total += Number(t.amount);
    sums.set(key, prev);
    all += Number(t.amount);
  }
  let i = 0;
  return [...sums.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .map(([key, v]) => ({
      key,
      ...v,
      share: all > 0 ? v.total / all : 0,
      color: key === "none" ? "#94a3b8" : PALETTE[i++ % PALETTE.length],
    }));
}
```

- [ ] **Step 8: Verificar e commitar.** `npm run build` passa; varredura de travessões.

```bash
git add src/types/finance.ts src/lib/validation/finance.ts src/lib/finance src/components/finance
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): tipos, validacao e funcoes puras da Onda 25

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Revisão, regras e categorias no servidor

**Files:**
- Create: `src/lib/data/review.ts`, `src/lib/actions/review.ts`, `src/lib/finance/bill-link.ts`
- Modify: `src/lib/actions/finance.ts`, `src/lib/pluggy/sync.ts`, `src/lib/data/pluggy.ts`, `src/lib/actions/pluggy.ts`

**Interfaces:**
- Consumes: `normalizeText`, `matchRule`, `occurrenceDate`, `isPaymentCandidate`, `rulePatternInput` (Task 2).
- Produces:
  - `getPendingReview(): Promise<Transaction[]>` e `getCategoryRules(): Promise<CategoryRule[]>` em `@/lib/data/review`
  - `reviewTransaction(id: number, categoryId: number | null, rulePattern: string | null): Promise<{ applied: number }>`, `markReviewed(ids: number[]): Promise<void>`, `deleteCategoryRule(id: number): Promise<void>` em `@/lib/actions/review`
  - `autoLinkBills(db: SupabaseClient, userId: string, txIds: number[]): Promise<number>` em `@/lib/finance/bill-link`
  - `createTransaction` passa a devolver `Promise<{ id: number }>` (a janela de "Lançar agora" da Task 8 usa)

- [ ] **Step 1: `src/lib/finance/bill-link.ts`**

```ts
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { shiftMonth } from "@/lib/dates";
import { occurrenceDate, isPaymentCandidate, type TxForMatch } from "./bills";
import type { Bill } from "@/types/finance";

/**
 * Pago automático (Onda 25): depois de gravar lançamentos, liga cada um à ocorrência em aberto de
 * uma conta a pagar ou receber quando ele é o ÚNICO candidato dela (ver isPaymentCandidate).
 * Nunca derruba quem salvou: qualquer erro (inclusive tabela ainda não criada) devolve 0.
 */
export async function autoLinkBills(db: SupabaseClient, userId: string, txIds: number[]): Promise<number> {
  if (txIds.length === 0) return 0;
  try {
    const { data: txData, error: txErr } = await db
      .from("transactions")
      .select("id,description,amount,type,occurred_on,is_transfer,is_card_payment")
      .eq("user_id", userId)
      .in("id", txIds);
    if (txErr || !txData?.length) return 0;
    const txs = txData as TxForMatch[];

    const { data: billData, error: billErr } = await db.from("bills").select("*").eq("user_id", userId);
    if (billErr || !billData?.length) return 0;
    const bills = billData as Bill[];

    // meses tocados: o de cada lançamento e os vizinhos (7 dias podem cruzar a virada do mês)
    const months = new Map<string, { year: number; month: number }>();
    for (const t of txs) {
      const [y, m] = t.occurred_on.split("-").map(Number);
      for (const off of [-1, 0, 1]) {
        const ym = shiftMonth(y, m, off);
        months.set(`${ym.year}-${ym.month}`, ym);
      }
    }
    const periods = [...months.values()].map(({ year, month }) => `${year}-${String(month).padStart(2, "0")}`);
    const minPeriod = `${periods.sort()[0]}-01`;

    const { data: payData, error: payErr } = await db
      .from("bill_payments")
      .select("bill_id,period,transaction_id")
      .eq("user_id", userId)
      .gte("period", minPeriod);
    if (payErr) return 0;
    const paid = new Set((payData ?? []).map((p) => `${p.bill_id}|${p.period}`));
    const usedTx = new Set((payData ?? []).map((p) => p.transaction_id).filter((v): v is number => v != null));

    const inserts: { user_id: string; bill_id: number; period: string; transaction_id: number; auto: boolean }[] = [];
    for (const { year, month } of months.values()) {
      for (const b of bills) {
        const date = occurrenceDate(b, year, month);
        if (!date || paid.has(`${b.id}|${date}`)) continue;
        const occ = { description: b.description, amount: Number(b.amount), type: b.type, date };
        const cands = txs.filter((t) => !usedTx.has(t.id) && isPaymentCandidate(occ, t));
        if (cands.length !== 1) continue;
        inserts.push({ user_id: userId, bill_id: b.id, period: date, transaction_id: cands[0].id, auto: true });
        paid.add(`${b.id}|${date}`);
        usedTx.add(cands[0].id);
      }
    }
    if (inserts.length === 0) return 0;
    const { error } = await db
      .from("bill_payments")
      .upsert(inserts, { onConflict: "bill_id,period", ignoreDuplicates: true });
    return error ? 0 : inserts.length;
  } catch {
    return 0;
  }
}
```

- [ ] **Step 2: `src/lib/data/review.ts`**

```ts
import { createClient } from "@/lib/supabase/server";
import type { CategoryRule, Transaction } from "@/types/finance";

/**
 * Lançamentos esperando revisão, de qualquer mês (é uma caixa de entrada: um lançamento antigo não
 * pode ficar escondido pelo mês visto). Fallback vazio se a coluna ainda não existir.
 */
export async function getPendingReview(): Promise<Transaction[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("reviewed", false)
    .order("occurred_on", { ascending: false })
    .order("id", { ascending: false })
    .limit(200);
  if (error) return [];
  return (data ?? []) as Transaction[];
}

/** Regras de categoria do usuário, da mais longa (mais específica) para a mais curta. */
export async function getCategoryRules(): Promise<CategoryRule[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("category_rules").select("id,pattern,category_id");
  if (error) return [];
  return ((data ?? []) as CategoryRule[]).sort((a, b) => b.pattern.length - a.pattern.length);
}
```

- [ ] **Step 3: `src/lib/actions/review.ts`**

```ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { idParam, categoryIdParam } from "@/lib/validation/common";
import { rulePatternInput } from "@/lib/validation/finance";
import { normalizeText, } from "@/lib/finance/text";
import { matchRule } from "@/lib/finance/rules";

function revalidate() {
  revalidatePath("/financas");
  revalidatePath("/");
}

/**
 * Confirma a categoria de um lançamento e o marca como revisado. Com `rulePattern`, grava a regra
 * (texto normalizado; o mesmo texto troca a categoria da regra existente) e aplica a categoria nos
 * outros lançamentos ainda para revisar que batem com ela (continuam para revisar: a regra sugere,
 * a revisão confirma). Devolve quantos outros receberam a categoria.
 */
export async function reviewTransaction(
  id: number,
  categoryId: number | null,
  rulePattern: string | null
): Promise<{ applied: number }> {
  const rowId = idParam.parse(id);
  const catId = categoryIdParam.parse(categoryId);
  const { supabase, userId } = await requireUser();

  const { error } = await supabase
    .from("transactions")
    .update({ category_id: catId, reviewed: true })
    .eq("id", rowId);
  if (error) throw new Error(error.message);

  let applied = 0;
  if (rulePattern !== null && catId !== null) {
    const pattern = normalizeText(rulePatternInput.parse(rulePattern));
    if (pattern.length < 2) throw new Error("Texto da regra muito curto");
    const { error: ruleErr } = await supabase
      .from("category_rules")
      .upsert({ user_id: userId, pattern, category_id: catId }, { onConflict: "user_id,pattern" });
    if (ruleErr) throw new Error(ruleErr.message);

    const { data: pending } = await supabase
      .from("transactions")
      .select("id,description")
      .eq("reviewed", false)
      .eq("is_transfer", false)
      .eq("is_card_payment", false);
    const ids = (pending ?? [])
      .filter((t) => matchRule(t.description as string, [{ pattern, category_id: catId }]) !== null)
      .map((t) => t.id as number);
    if (ids.length > 0) {
      const { error: upErr } = await supabase.from("transactions").update({ category_id: catId }).in("id", ids);
      if (upErr) throw new Error(upErr.message);
      applied = ids.length;
    }
  }
  revalidate();
  return { applied };
}

const idsParam = z.array(idParam).min(1).max(500);

/** Marca como revisados (botão "Revisado" da linha e "Marcar tudo como revisado"). */
export async function markReviewed(ids: number[]) {
  const rowIds = idsParam.parse(ids);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("transactions").update({ reviewed: true }).in("id", rowIds);
  if (error) throw new Error(error.message);
  revalidate();
}

export async function deleteCategoryRule(id: number) {
  const rowId = idParam.parse(id);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("category_rules").delete().eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}
```
  (Remova a vírgula sobrando em `import { normalizeText, }` se o formatador reclamar.)

- [ ] **Step 4: `src/lib/actions/finance.ts`, categorias.**
  - `ensureDefaultCategories`: troque o `insert(rows)` por um upsert que ignora repetidas (o índice único da migração 0023 fecha a corrida):
    ```ts
    const { error: insErr } = await supabase
      .from("categories")
      .upsert(rows, { onConflict: "user_id,kind,name_key", ignoreDuplicates: true });
    ```
  - `createCategory` e `updateCategory`: depois da escrita, se `error?.code === "23505"`, lance `new Error("Já existe uma categoria com esse nome.")`; senão, `new Error(error.message)` como hoje.
  - `deleteCategory`: sem mudança (a regra ligada some pelo `on delete cascade`).

- [ ] **Step 5: `src/lib/actions/finance.ts`, lançamentos.**
  - Importe `autoLinkBills` de `@/lib/finance/bill-link` e `matchRule` de `@/lib/finance/rules`.
  - `createTransaction`: grave e devolva o id, e rode o pago automático:
    ```ts
    export async function createTransaction(raw: unknown): Promise<{ id: number }> {
      const input = normalizeTx(transactionInput.parse(raw));
      const { supabase, userId } = await requireUser();
      await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");
      const { data, error } = await supabase
        .from("transactions")
        .insert({ ...input, user_id: userId })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      const id = (data as { id: number }).id;
      await autoLinkBills(supabase, userId, [id]);
      revalidate();
      return { id };
    }
    ```
  - `bulkCreateTransactions` (importação OFX): marque a origem, aplique as regras em quem chegou sem categoria e defina `reviewed`:
    ```ts
    export async function bulkCreateTransactions(raw: unknown) {
      const arr = transactionInput.array().parse(raw);
      const { supabase, userId } = await requireUser();
      await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");
      const { data: ruleData } = await supabase.from("category_rules").select("pattern,category_id");
      const rules = (ruleData ?? []) as { pattern: string; category_id: number }[];
      const rows = arr.map((t) => {
        const base = normalizeTx(t);
        const category_id =
          base.category_id ?? (base.is_card_payment ? null : matchRule(base.description, rules));
        return {
          ...base,
          category_id,
          // o que o usuário já categorizou na tela de importar conta como revisado
          reviewed: base.category_id !== null || base.is_card_payment,
          source: "ofx" as const,
          user_id: userId,
        };
      });
      const { data, error } = await supabase.from("transactions").insert(rows).select("id");
      if (error) throw new Error(error.message);
      await autoLinkBills(supabase, userId, (data ?? []).map((r) => r.id as number));
      revalidate();
    }
    ```

- [ ] **Step 6: `src/lib/pluggy/sync.ts`.** Em `syncContas`, antes do laço das contas, leia as regras do usuário (escopo por `userId`, porque pode rodar com service_role):
  ```ts
  const { data: ruleData } = await db.from("category_rules").select("pattern,category_id").eq("user_id", userId);
  const rules = (ruleData ?? []) as { pattern: string; category_id: number }[];
  ```
  Em cada linha montada: `category_id: matchRule(t.description || "", rules)` (troque o comentário "chega sem categoria de propósito" por "a regra sugere a categoria; a revisão confirma") e acrescente `reviewed: false`. Depois do `upsert(...).select("id")`, chame `await autoLinkBills(db, userId, (data ?? []).map((r) => r.id as number));`. Importe `matchRule` de `@/lib/finance/rules` e `autoLinkBills` de `@/lib/finance/bill-link`.

- [ ] **Step 7: Fila antiga.** Apague `getPendingCategorization` de `src/lib/data/pluggy.ts` e `categorizeTransactions` de `src/lib/actions/pluggy.ts` (a revisão substitui). Quem os importa (`financas/page.tsx`, `categorization-queue.tsx`) quebra: em `page.tsx`, troque a chamada por `getPendingReview()` de `@/lib/data/review` e mantenha a fila renderizando com essa lista por enquanto; em `categorization-queue.tsx`, troque `categorizeTransactions(ids, cat)` por um laço com `reviewTransaction(id, cat, null)`. Os dois arquivos são refeitos nas Tasks 5 e 6; aqui só o build precisa passar.

- [ ] **Step 8: Verificar e commitar.** `npm run build`; varredura de travessões.

```bash
git add src/lib src/app src/components/finance
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): revisao com regras, categorias sem repeticao e pago automatico na gravacao

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Contas a pagar e dados das abas

**Files:**
- Create: `src/lib/data/bills.ts`, `src/lib/actions/bills.ts`
- Modify: `src/lib/data/finance.ts`, `src/lib/actions/finance.ts`, `src/lib/validation/finance.ts`

**Interfaces:**
- Consumes: `billInput`, `periodParam`, `occurrenceDate`, `billOccurrences`, `isPaymentCandidate`, `daysBetween` (Task 2); `createTransaction` (Task 3).
- Produces:
  - `getBillsMonth(year: number, month: number, today: string): Promise<{ bills: Bill[]; occurrences: BillOccurrence[] }>` em `@/lib/data/bills`
  - `getRecurringCandidates(year: number, month: number, existingNames: string[]): Promise<RecurringCandidate[]>` em `@/lib/data/finance`
  - `createBill(raw: unknown)`, `updateBill(id: number, raw: unknown)`, `deleteBill(id: number)`, `findBillCandidates(billId: number, period: string): Promise<Transaction[]>`, `payBill(billId: number, period: string, mode: PayMode)`, `unpayBill(billId: number, period: string)` em `@/lib/actions/bills`, com `type PayMode = { kind: "link"; transactionId: number } | { kind: "create" } | { kind: "none" }` exportado
  - `getFinanceData` com `totals.expense` sem pagamento de fatura

- [ ] **Step 1: `src/lib/data/finance.ts`, só a compra conta.** No cálculo de `expense` em `getFinanceData`, filtre `t.type === "expense" && !t.is_transfer && !t.is_card_payment` e troque o comentário da Onda 20 por:
  ```ts
  // Só a compra conta (Onda 25, decisão do dono, desfaz a regra da Onda 20): a compra no cartão é a
  // despesa, no dia e na categoria dela; o pagamento da fatura só tira o dinheiro da conta e quita o
  // cartão. O cálculo da fatura (lib/finance/invoice.ts) não muda.
  ```

- [ ] **Step 2: `src/lib/data/finance.ts`, o que sai e o que entra.**
  - Apague `getMonthlyPlan`, `MonthlyPlanData`, `getMonthlyExpenseSeries`, `getSubscriptions` e `SubscriptionsData`.
  - Mantenha `normalizeDesc`, `median`, `mode`, `TxSlim` e `detectCandidates`, mudando a assinatura de `detectCandidates` para `(txs: TxSlim[], existingNames: string[]): RecurringCandidate[]` (o `existingKeys` passa a ser `new Set(existingNames.map(normalizeDesc))`).
  - Acrescente:
    ```ts
    /**
     * "Encontrados no histórico" de Próximos: despesas que se repetem em 3+ dos últimos 6 meses com
     * valor estável e que ainda não são contas cadastradas (existingNames = descrições das contas).
     */
    export async function getRecurringCandidates(
      year: number,
      month: number,
      existingNames: string[]
    ): Promise<RecurringCandidate[]> {
      const supabase = await createClient();
      const from = shiftMonth(year, month, -5);
      const { start } = monthBounds(from.year, from.month);
      const { end } = monthBounds(year, month);
      const { data, error } = await supabase
        .from("transactions")
        .select("description,amount,occurred_on,category_id,bank_id,card_id")
        .eq("type", "expense")
        .eq("is_card_payment", false)
        .eq("is_transfer", false)
        .eq("installments", 1)
        .gte("occurred_on", start)
        .lte("occurred_on", end)
        .order("occurred_on", { ascending: true })
        .order("id", { ascending: true });
      if (error) return [];
      return detectCandidates((data ?? []) as TxSlim[], existingNames);
    }
    ```
  - Ajuste os imports de tipo (sai `Subscription`, `PlannedItem`, `PlanSuggestion`; fica `RecurringCandidate`).

- [ ] **Step 3: `src/lib/data/bills.ts`**

```ts
import { createClient } from "@/lib/supabase/server";
import { monthBounds } from "@/lib/dates";
import { billOccurrences } from "@/lib/finance/bills";
import type { Bill, BillOccurrence, BillPayment } from "@/types/finance";

/**
 * Contas a pagar e receber e as ocorrências delas no mês visto (sem as faturas, que a página monta
 * a partir dos cartões). Fallback vazio se as tabelas ainda não existirem.
 */
export async function getBillsMonth(
  year: number,
  month: number,
  today: string
): Promise<{ bills: Bill[]; occurrences: BillOccurrence[] }> {
  const supabase = await createClient();
  const { start, end } = monthBounds(year, month);
  const [billsRes, paysRes] = await Promise.all([
    supabase.from("bills").select("*").order("description"),
    supabase
      .from("bill_payments")
      .select("id,bill_id,period,transaction_id,auto")
      .gte("period", start)
      .lte("period", end),
  ]);
  if (billsRes.error || paysRes.error) return { bills: [], occurrences: [] };
  const bills = ((billsRes.data ?? []) as Bill[]).map((b) => ({ ...b, amount: Number(b.amount) }));
  const payments = (paysRes.data ?? []) as BillPayment[];
  return { bills, occurrences: billOccurrences(bills, payments, year, month, today) };
}
```

- [ ] **Step 4: `src/lib/actions/bills.ts`**

```ts
"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { enforceRate } from "@/lib/ratelimit";
import { idParam } from "@/lib/validation/common";
import { billInput, periodParam } from "@/lib/validation/finance";
import { isPaymentCandidate, type TxForMatch } from "@/lib/finance/bills";
import { shiftMonth } from "@/lib/dates";
import type { Bill, Transaction } from "@/types/finance";

function revalidate() {
  revalidatePath("/financas");
  revalidatePath("/");
}

/** Compra no cartão não mexe no saldo do banco: com cartão, a conta bancária fica nula. */
function normalizeBill<T extends { card_id: number | null; bank_id: number | null }>(b: T): T {
  return b.card_id ? { ...b, bank_id: null } : b;
}

export async function createBill(raw: unknown) {
  const input = normalizeBill(billInput.parse(raw));
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas operações em finanças. Aguarde um instante.");
  const { error } = await supabase.from("bills").insert({ ...input, user_id: userId });
  if (error) throw new Error(error.message);
  revalidate();
}

export async function updateBill(id: number, raw: unknown) {
  const rowId = idParam.parse(id);
  const input = normalizeBill(billInput.parse(raw));
  const { supabase } = await requireUser();
  const { error } = await supabase.from("bills").update(input).eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}

/** Exclui a conta e os pagamentos dela (cascade). Os lançamentos ficam. */
export async function deleteBill(id: number) {
  const rowId = idParam.parse(id);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("bills").delete().eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidate();
}

async function readBill(billId: number): Promise<Bill> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("bills").select("*").eq("id", billId).single();
  if (error) throw new Error(error.message);
  return { ...(data as Bill), amount: Number((data as Bill).amount) };
}

/**
 * Lançamentos que podem ser o pagamento desta ocorrência (janela de 7 dias, mesma regra do pago
 * automático) e que ainda não estão ligados a outra conta.
 */
export async function findBillCandidates(billId: number, period: string): Promise<Transaction[]> {
  const id = idParam.parse(billId);
  const date = periodParam.parse(period);
  const bill = await readBill(id);
  const { supabase } = await requireUser();
  const [y, m] = date.split("-").map(Number);
  const prev = shiftMonth(y, m, -1);
  const next = shiftMonth(y, m, 1);
  const from = `${prev.year}-${String(prev.month).padStart(2, "0")}-20`;
  const to = `${next.year}-${String(next.month).padStart(2, "0")}-10`;
  const [txRes, payRes] = await Promise.all([
    supabase.from("transactions").select("*").gte("occurred_on", from).lte("occurred_on", to),
    supabase.from("bill_payments").select("transaction_id").not("transaction_id", "is", null),
  ]);
  if (txRes.error) throw new Error(txRes.error.message);
  const used = new Set((payRes.data ?? []).map((p) => p.transaction_id as number));
  const occ = { description: bill.description, amount: bill.amount, type: bill.type, date };
  return ((txRes.data ?? []) as Transaction[]).filter(
    (t) => !used.has(t.id) && isPaymentCandidate(occ, t as TxForMatch)
  );
}

export type PayMode = { kind: "link"; transactionId: number } | { kind: "create" } | { kind: "none" };

/**
 * "Paguei" / "Recebi": liga a ocorrência a um lançamento que já existe, lança agora (cria o
 * lançamento com os dados da conta, na data da ocorrência) ou só marca sem lançamento.
 */
export async function payBill(billId: number, period: string, mode: PayMode) {
  const id = idParam.parse(billId);
  const date = periodParam.parse(period);
  const { supabase, userId } = await requireUser();
  let transactionId: number | null = null;

  if (mode.kind === "link") {
    transactionId = idParam.parse(mode.transactionId);
  } else if (mode.kind === "create") {
    const bill = await readBill(id);
    const { data, error } = await supabase
      .from("transactions")
      .insert({
        description: bill.description,
        amount: bill.amount,
        type: bill.type,
        category_id: bill.category_id,
        bank_id: bill.card_id ? null : bill.bank_id,
        card_id: bill.card_id,
        is_card_payment: false,
        occurred_on: date,
        user_id: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    transactionId = (data as { id: number }).id;
  }

  const { error } = await supabase
    .from("bill_payments")
    .upsert(
      { user_id: userId, bill_id: id, period: date, transaction_id: transactionId, auto: false },
      { onConflict: "bill_id,period" }
    );
  if (error) throw new Error(error.message);
  revalidate();
}

/** Desfaz o pago desta ocorrência. O lançamento ligado continua existindo. */
export async function unpayBill(billId: number, period: string) {
  const id = idParam.parse(billId);
  const date = periodParam.parse(period);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("bill_payments").delete().eq("bill_id", id).eq("period", date);
  if (error) throw new Error(error.message);
  revalidate();
}
```

- [ ] **Step 5: Saem assinaturas e planejamento.** Em `src/lib/actions/finance.ts`, apague `createSubscription`, `updateSubscription`, `deleteSubscription`, `createPlannedItem`, `updatePlannedItem`, `deletePlannedItem`, `realizePlannedItem`, `unrealizePlannedItem` e os imports que ficarem sem uso (`subscriptionInput`, `plannedItemInput`, `PlannedItem`). Em `src/lib/validation/finance.ts`, apague `subscriptionInput` e `plannedItemInput`; em `src/types/finance.ts`, apague `Subscription`, `PlannedItem` e `PlanSuggestion`. `subscriptions-section.tsx` e `planning-section.tsx` passam a não compilar: apague os dois arquivos agora e, em `page.tsx`, tire as abas `recorrentes` e `agendadas` do render (deixe-as caindo em `visao` pela validação de aba; a página toda é refeita na Task 5). Tire também de `page.tsx` as chamadas a `getSubscriptions`, `getMonthlyPlan` e `getMonthlyExpenseSeries` e o `MonthlyExpenseChart` (apague `monthly-expense-chart.tsx`). `buildCardForecast` usava `subs.subscriptions`: passe `[]` por enquanto e, na Task 7, troque pela lista de contas mensais no cartão (ver lá).

- [ ] **Step 6: Verificar e commitar.** `npm run build`; varredura de travessões; `rg "getSubscriptions|getMonthlyPlan|getMonthlyExpenseSeries|planned_items|from\(\"subscriptions\"\)" src` sem resultado.

```bash
git add -A src
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): contas a pagar e receber, pago na mao e candidatos do historico

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

> **Controlador:** depois desta task, peça ao dono o OK para rodar as três migrações (Task 1) no Supabase, nesta ordem, antes de conferir as telas das Tasks 5 a 9 no navegador.

---
### Task 5: Topo, abas e Resumo

**Files:**
- Modify: `src/components/ui/select-menu.tsx`, `src/components/ui/icon-picker.tsx` (vidro)
- Create: `src/components/finance/finance-header.tsx`, `src/components/finance/finance-tabs.tsx`, `src/components/finance/summary-view.tsx`
- Modify: `src/app/(app)/financas/page.tsx` (reescrita; as abas Lançamentos, Contas e Próximos entram nas Tasks 6 a 8)

**Interfaces:**
- Consumes: `getFinanceData`, `getCardPayments` (`@/lib/data/finance`); `getPendingReview`, `getCategoryRules` (Task 3); `invoiceStatus` e `categoryTotals` (Task 2).
- Produces:
  - `type Aba = "resumo" | "lancamentos" | "contas" | "proximos"` e `financeHref(aba: Aba, offset: number, extra?: Record<string, string>): string`, exportados de `finance-tabs.tsx`
  - `FinanceHeader({ monthLabel, offset, banks, cards, categories, rules })` (client; abre Novo lançamento, Importar e Categorias e regras)
  - `SummaryView({ tenho, devo, faturaAtual, entrou, saiu, categories, monthLabel })`
  - Na página, as variáveis `today` (snapshot de hoje), `data` (mês visto), `pending`, `rules`, `todayCardPayments` ficam disponíveis para as Tasks 6 a 8.

- [ ] **Step 1: Skill de front.** Invoque `frontend-design:frontend-design` e abra o exemplo aprovado `D:\Projetos\Zenite\testes-design\imersivo\financas.html` (versão A do Resumo) como referência de espaçamento, tamanhos e cores. Não copie o CSS do exemplo: monte com as peças de `@/components/immersive` e Tailwind.

- [ ] **Step 2: `select-menu.tsx` e `icon-picker.tsx` no vidro.** Leia os dois arquivos. Troque só as classes de tema claro, sem mudar props nem comportamento:
  - gatilho do select: `GLASS_FIELD` de `@/components/immersive` (com `flex items-center justify-between gap-2 text-left`) no lugar de `border-border bg-background`/`bg-card`;
  - painel aberto (lista e grade de ícones): `imm-glass-strong rounded-2xl border border-white/15 text-white shadow-2xl`;
  - item: `hover:bg-white/10`, selecionado `bg-white/15`, texto secundário `text-white/60`, busca interna com `GLASS_FIELD`;
  - troque `text-muted-foreground` por `text-white/60`, `border-border` por `border-white/10`, `bg-accent`/`bg-muted` por `bg-white/10`, `text-primary` por `text-white`.
  Confira com `rg "bg-card|bg-popover|bg-muted|bg-accent|bg-primary|border-border|text-muted-foreground|text-primary" src/components/ui/select-menu.tsx src/components/ui/icon-picker.tsx` sem resultado.

- [ ] **Step 3: `src/components/finance/finance-tabs.tsx`**

```tsx
"use client";

import { useRouter } from "next/navigation";
import { PillTabs } from "@/components/immersive";

export type Aba = "resumo" | "lancamentos" | "contas" | "proximos";

/** URL de uma aba de Finanças mantendo o mês visto (e filtros extras, como conta). */
export function financeHref(aba: Aba, offset: number, extra: Record<string, string> = {}): string {
  const p = new URLSearchParams({ aba });
  if (offset) p.set("m", String(offset));
  for (const [k, v] of Object.entries(extra)) p.set(k, v);
  return `/financas?${p.toString()}`;
}

/** As quatro abas de Finanças, por URL (?aba=). */
export function FinanceTabs({ aba, offset, pending }: { aba: Aba; offset: number; pending: number }) {
  const router = useRouter();
  return (
    <PillTabs<Aba>
      label="Seções de Finanças"
      value={aba}
      onChange={(v) => router.push(financeHref(v, offset))}
      items={[
        { value: "resumo", label: "Resumo" },
        { value: "lancamentos", label: pending > 0 ? `Lançamentos · ${pending} para revisar` : "Lançamentos" },
        { value: "contas", label: "Contas e cartões" },
        { value: "proximos", label: "Próximos" },
      ]}
    />
  );
}
```

- [ ] **Step 4: `src/components/finance/finance-header.tsx`.** Topo com título, mês, ações e as janelas que o topo abre. O formulário de Novo lançamento (`TransactionFormSheet`) é criado na Task 6 e o de Categorias e regras (`CategoriesRulesSheet`) na Task 9: nesta task, deixe os estados `newOpen` e `catsOpen` e renderize as janelas **só depois** que elas existirem (até lá, os botões abrem um `toast.info("Disponível na próxima etapa")`, que as Tasks 6 e 9 trocam pela janela). Importar usa o `ImportModal` atual.

```tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, Upload, Tags, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { PageHero, HeroAction, HERO_GLASS, GlassSheet } from "@/components/immersive";
import { ensureDefaultCategories } from "@/lib/actions/finance";
import { ImportModal } from "./import-modal";
import type { BankWithBalance, CardWithInvoice, Category, CategoryRule } from "@/types/finance";

export function FinanceHeader({
  monthLabel,
  offset,
  banks,
  cards,
  categories,
  rules,
}: {
  monthLabel: string;
  offset: number;
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  categories: Category[];
  rules: CategoryRule[];
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [newOpen, setNewOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  // ação rápida "Nova transação" (/financas?new=1) abre o Novo lançamento
  useEffect(() => {
    if (params.get("new") === "1") {
      setNewOpen(true);
      const p = new URLSearchParams(params.toString());
      p.delete("new");
      router.replace(`/financas${p.size ? `?${p.toString()}` : ""}`);
    }
  }, [params, router]);

  // primeiro acesso: semeia as categorias padrão (o índice único impede repetição)
  useEffect(() => {
    if (categories.length === 0) ensureDefaultCategories().then(() => router.refresh()).catch(() => {});
  }, [categories.length, router]);

  function goMonth(o: number) {
    const p = new URLSearchParams(params.toString());
    if (o) p.set("m", String(o));
    else p.delete("m");
    router.push(`/financas?${p.toString()}`);
  }

  const monthNav = (
    <div className="flex items-center gap-1">
      <button type="button" onClick={() => goMonth(offset - 1)} aria-label="Mês anterior" className="grid h-8 w-8 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[8.5rem] select-none text-center text-sm font-medium capitalize text-white/90">{monthLabel}</span>
      <button type="button" onClick={() => goMonth(offset + 1)} aria-label="Próximo mês" className="grid h-8 w-8 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white">
        <ChevronRight className="h-4 w-4" />
      </button>
      {offset !== 0 && (
        <button type="button" onClick={() => goMonth(0)} className="ml-1 rounded-full px-2.5 py-1 text-xs font-medium text-white/70 hover:bg-white/15 hover:text-white">
          Hoje
        </button>
      )}
    </div>
  );

  return (
    <>
      <PageHero
        title="Finanças"
        status={monthNav}
        actions={
          <>
            <HeroAction icon={Tags} className="hidden md:inline-flex" onClick={() => setCatsOpen(true)}>
              Categorias e regras
            </HeroAction>
            <HeroAction icon={Upload} className="hidden md:inline-flex" onClick={() => setImportOpen(true)}>
              Importar
            </HeroAction>
            <HeroAction icon={Plus} variant="solid" onClick={() => setNewOpen(true)}>
              Novo lançamento
            </HeroAction>
            <button type="button" aria-label="Mais ações" onClick={() => setMoreOpen(true)} className={`${HERO_GLASS} md:hidden`}>
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </>
        }
      />

      {moreOpen && (
        <GlassSheet title="Finanças" onClose={() => setMoreOpen(false)}>
          <div className="space-y-1">
            {[
              { label: "Categorias e regras", icon: Tags, run: () => setCatsOpen(true) },
              { label: "Importar extrato", icon: Upload, run: () => setImportOpen(true) },
            ].map((it) => (
              <button
                key={it.label}
                type="button"
                onClick={() => { setMoreOpen(false); it.run(); }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium text-white hover:bg-white/10"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/12"><it.icon className="h-4 w-4" /></span>
                {it.label}
              </button>
            ))}
          </div>
        </GlassSheet>
      )}

      {importOpen && <ImportModal banks={banks} cards={cards} categories={categories} onClose={() => setImportOpen(false)} />}
      {/* newOpen: TransactionFormSheet (Task 6). catsOpen: CategoriesRulesSheet (Task 9). */}
    </>
  );
}
```
  Os estados `newOpen` e `catsOpen` e a prop `rules` ficam sem leitura até as Tasks 6 e 9 (o `tsconfig` não tem `noUnusedLocals`, o build passa). Clicar em Novo lançamento ou Categorias e regras ainda não abre nada nesta etapa.

- [ ] **Step 5: `src/components/finance/summary-view.tsx`**

```tsx
import { Wallet, CreditCard, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { GlassCard, GlassEmpty } from "@/components/immersive";
import { EntityIcon } from "@/components/ui/entity-icon";
import { Reveal } from "@/components/effects/reveal";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { CategoryTotal } from "@/lib/finance/category-totals";

/** Aba Resumo (versão A aprovada): Sobra em destaque, o mês visto e gastos por categoria em barras. */
export function SummaryView({
  tenho,
  devo,
  faturaAtual,
  entrou,
  saiu,
  categories,
  monthLabel,
}: {
  tenho: number;
  devo: number;
  faturaAtual: number;
  entrou: number;
  saiu: number;
  categories: CategoryTotal[];
  monthLabel: string;
}) {
  const sobra = tenho - devo;
  const resultado = entrou - saiu;
  const maxBar = Math.max(entrou, saiu, 1);
  const maxCat = Math.max(...categories.map((c) => c.total), 1);

  return (
    <Reveal stagger className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <GlassCard body="padded">
          <p className="text-sm font-medium text-white/70">Sobra hoje</p>
          <p className={cn("mt-1 font-display text-4xl font-bold tracking-tight tabular-nums md:text-5xl", sobra < 0 ? "text-red-300" : "text-white")}>
            {formatBRL(sobra)}
          </p>
          <p className="mt-1 text-xs text-white/55">O que você tem nas contas menos o que deve nos cartões.</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/8 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-white/65"><Wallet className="h-3.5 w-3.5" /> Tenho</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-white">{formatBRL(tenho)}</p>
            </div>
            <div className="rounded-2xl bg-white/8 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-white/65"><CreditCard className="h-3.5 w-3.5" /> Devo</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-white">{formatBRL(devo)}</p>
              <p className="mt-0.5 text-[11px] text-white/55">fatura atual {formatBRL(faturaAtual)}</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard title={<span className="capitalize">{monthLabel}</span>} body="padded">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <p className="flex items-center gap-1 text-xs text-white/65"><ArrowDownLeft className="h-3.5 w-3.5 text-emerald-300" /> Entrou</p>
              <p className="mt-1 font-semibold tabular-nums text-emerald-300">{formatBRL(entrou)}</p>
            </div>
            <div>
              <p className="flex items-center gap-1 text-xs text-white/65"><ArrowUpRight className="h-3.5 w-3.5 text-red-300" /> Saiu</p>
              <p className="mt-1 font-semibold tabular-nums text-white">{formatBRL(saiu)}</p>
            </div>
            <div>
              <p className="text-xs text-white/65">Resultado</p>
              <p className={cn("mt-1 font-semibold tabular-nums", resultado < 0 ? "text-red-300" : "text-white")}>{formatBRL(resultado)}</p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-emerald-400/85" style={{ width: `${(entrou / maxBar) * 100}%` }} />
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-red-400/85" style={{ width: `${(saiu / maxBar) * 100}%` }} />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-white/50">Pagamento de fatura e transferência não entram em Saiu: a compra já contou.</p>
        </GlassCard>
      </div>

      <GlassCard title="Gastos por categoria" body={categories.length ? "padded" : "none"}>
        {categories.length === 0 ? (
          <GlassEmpty lottie="/lottie/empty-finance.lottie" text="Nenhum gasto neste mês." />
        ) : (
          <ul className="space-y-3.5">
            {categories.map((c) => (
              <li key={c.key} className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white">
                  <EntityIcon value={c.icon} size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-medium text-white">{c.name}</p>
                    <p className="shrink-0 text-sm font-semibold tabular-nums text-white">{formatBRL(c.total)}</p>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full" style={{ width: `${(c.total / maxCat) * 100}%`, backgroundColor: c.color }} />
                    </div>
                    <span className="w-9 shrink-0 text-right text-[11px] tabular-nums text-white/55">{Math.round(c.share * 100)}%</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </GlassCard>
    </Reveal>
  );
}
```
  O arquivo `/lottie/empty-finance.lottie` não existe (nenhum `.lottie` existe hoje em `public/`); o `GlassEmpty` mostra só a frase nesse caso, como nas outras áreas. Confira se `Reveal` aceita `className` e `stagger` (é usado assim em `stat-strip.tsx`).

- [ ] **Step 6: `src/app/(app)/financas/page.tsx`, reescrita.** Substitua o arquivo inteiro. As abas que ainda não existem mostram um `GlassCard` com "Em construção" até as Tasks 6 a 8 trocarem pelo componente certo.

```tsx
import { redirect } from "next/navigation";
import { getFinanceData, getCardPayments } from "@/lib/data/finance";
import { getPendingReview, getCategoryRules } from "@/lib/data/review";
import { currentYearMonth, shiftMonth, monthLabel, todayISO } from "@/lib/dates";
import { invoiceStatus } from "@/lib/finance/invoice-status";
import { categoryTotals } from "@/lib/finance/category-totals";
import { GlassCard, GlassError } from "@/components/immersive";
import { FinanceHeader } from "@/components/finance/finance-header";
import { FinanceTabs, type Aba } from "@/components/finance/finance-tabs";
import { SummaryView } from "@/components/finance/summary-view";

const ABAS: readonly Aba[] = ["resumo", "lancamentos", "contas", "proximos"];
/** Endereços antigos (Onda 19 a 24) continuam funcionando. */
const LEGADO: Record<string, Aba> = {
  visao: "resumo",
  transacoes: "lancamentos",
  cartoes: "contas",
  agendadas: "proximos",
  recorrentes: "proximos",
};

export default async function FinancasPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string; conta?: string; aba?: string; new?: string }>;
}) {
  const sp = await searchParams;
  if (sp.aba && LEGADO[sp.aba]) {
    const p = new URLSearchParams({ aba: LEGADO[sp.aba] });
    if (sp.m) p.set("m", sp.m);
    if (sp.conta) p.set("conta", sp.conta);
    if (sp.new) p.set("new", sp.new);
    redirect(`/financas?${p.toString()}`);
  }
  const aba: Aba = ABAS.includes(sp.aba as Aba) ? (sp.aba as Aba) : "resumo";
  const offset = Number(sp.m) || 0; // meses futuros continuam permitidos

  const { year: cy, month: cm } = currentYearMonth();
  const { year, month } = shiftMonth(cy, cm, offset);
  const today = todayISO();
  const label = monthLabel(year, month);

  let data: Awaited<ReturnType<typeof getFinanceData>>;
  let now: Awaited<ReturnType<typeof getFinanceData>>;
  try {
    data = await getFinanceData(year, month);
    // Tenho, Devo e Sobra são sempre de hoje, mesmo olhando outro mês
    now = offset === 0 ? data : await getFinanceData(cy, cm);
  } catch (e) {
    return <GlassError title="Finanças" heading="Não foi possível carregar Finanças" message={e instanceof Error ? e.message : "Erro desconhecido"} />;
  }

  const [pending, rules, todayCardPayments] = await Promise.all([
    getPendingReview(),
    getCategoryRules(),
    getCardPayments(cy, cm).catch(() => []),
  ]);

  let body: React.ReactNode;
  if (aba === "resumo") {
    const tenho = now.banks.reduce((s, b) => s + b.balance, 0);
    const devo = now.cards.reduce((s, c) => s + Math.max(c.utilizado_total, 0), 0);
    const faturaAtual = now.cards
      .filter((c) => invoiceStatus(c, todayCardPayments.filter((t) => t.card_id === c.id), today).estado !== "paga")
      .reduce((s, c) => s + c.fatura_mes, 0);
    body = (
      <SummaryView
        tenho={tenho}
        devo={devo}
        faturaAtual={faturaAtual}
        entrou={data.totals.income}
        saiu={data.totals.expense}
        categories={categoryTotals(data.monthTransactions, data.categories)}
        monthLabel={label}
      />
    );
  } else {
    body = <GlassCard body="padded"><p className="text-sm text-white/70">Em construção.</p></GlassCard>;
  }

  return (
    <div className="space-y-5">
      <FinanceHeader
        monthLabel={label}
        offset={offset}
        banks={data.banks}
        cards={data.cards}
        categories={data.categories}
        rules={rules}
      />
      <FinanceTabs aba={aba} offset={offset} pending={pending.length} />
      {body}
    </div>
  );
}
```
  Apague `month-nav.tsx` (o topo novo substitui) se `rg "month-nav" src` não mostrar outro uso. Os componentes antigos que a página deixou de importar ficam no disco até a Task 9 (o build não reclama de arquivo sem uso). `buildCategorySlices` (`lib/finance/category-chart.ts`) deixa de ser usado: apague o arquivo se `rg "category-chart" src` só mostrar os componentes de rosca, que saem na Task 9 (nesse caso apague-o na Task 9).

- [ ] **Step 7: Verificar e commitar.** `npm run build`; varredura de travessões.

```bash
git add -A src
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): topo, quatro abas e Resumo no vidro

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Lançamentos

**Files:**
- Create: `src/components/finance/transactions-view.tsx`, `src/components/finance/transaction-sheet.tsx`, `src/components/finance/transaction-form-sheet.tsx`
- Modify: `src/app/(app)/financas/page.tsx`, `src/components/finance/finance-header.tsx`, `src/components/finance/money-input.tsx`, `src/components/finance/category-select.tsx`
- Delete: `transactions-section.tsx`, `statement.tsx`, `statement-account-select.tsx`, `categorization-queue.tsx`

**Interfaces:**
- Consumes: `getBankStatement`, `BankStatement` (`@/lib/data/finance`); `reviewTransaction`, `markReviewed` (Task 3); `suggestPattern` (Task 2); `financeHref` (Task 5); actions atuais `createTransaction`, `updateTransaction`, `deleteTransaction`, `createInstallmentPurchase`, `createTransfer`, `deleteTransferGroup`, `deleteTransactionGroup`, `renameInstallmentGroup`; `cycleWindow` (`@/lib/finance/billing-cycle`).
- Produces:
  - `TransactionsView({ transactions, pending, categories, banks, cards, statement, conta, offset })`
  - `TransactionSheet({ tx, all, categories, banks, cards, onClose })`
  - `TransactionFormSheet({ banks, cards, categories, defaultDate, onClose })` (a Task 5 a usa no topo)

- [ ] **Step 1: `money-input.tsx` e `category-select.tsx` no vidro.** Leia os dois. No `MoneyInput`, o campo passa a usar `GLASS_FIELD` (prefixo "R$" em `text-white/60`). No `CategorySelect`, troque as classes de tema claro pelas do vidro (mesmas trocas do Step 2 da Task 5) e confirme que ele já não manda `monthly_limit` (Task 2). Props não mudam.

- [ ] **Step 2: `src/components/finance/transaction-form-sheet.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, PillTabs, GLASS_FIELD, useSheetClose } from "@/components/immersive";
import { SelectMenu } from "@/components/ui/select-menu";
import { createTransaction, createInstallmentPurchase, createTransfer } from "@/lib/actions/finance";
import { cycleWindow } from "@/lib/finance/billing-cycle";
import { shiftMonth, monthLabel } from "@/lib/dates";
import { parseBRL, formatBRL } from "@/lib/money";
import { MoneyInput } from "./money-input";
import { CategorySelect } from "./category-select";
import type { BankWithBalance, CardWithInvoice, Category } from "@/types/finance";

type Tipo = "expense" | "income" | "transfer" | "card";

const LABEL = "text-sm font-medium text-white/85";

/** Mês da fatura em que uma compra na data cai (procura o ciclo que contém a data). */
function invoiceMonthFor(card: CardWithInvoice, date: string): string | null {
  const [y, m] = date.split("-").map(Number);
  for (const off of [0, 1, 2]) {
    const ym = shiftMonth(y, m, off);
    const w = cycleWindow(card.closing_day, card.due_day, ym.year, ym.month);
    if (w && date >= w.start && date <= w.end) return monthLabel(ym.year, ym.month);
  }
  return null;
}

/** Novo lançamento: despesa, receita, transferência ou compra no cartão (com parcelas). */
export function TransactionFormSheet({
  banks,
  cards,
  categories,
  defaultDate,
  onClose,
}: {
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  categories: Category[];
  defaultDate: string;
  onClose: () => void;
}) {
  return (
    <GlassSheet title="Novo lançamento" onClose={onClose} footer={<SheetFooter secondary={{ label: "Cancelar" }} primary={{ label: "Salvar", icon: Check, type: "submit", form: "tx-form" }} />}>
      <Form banks={banks} cards={cards} categories={categories} defaultDate={defaultDate} />
    </GlassSheet>
  );
}

function Form({ banks, cards, categories, defaultDate }: { banks: BankWithBalance[]; cards: CardWithInvoice[]; categories: Category[]; defaultDate: string }) {
  const router = useRouter();
  const close = useSheetClose();
  const [tipo, setTipo] = useState<Tipo>("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [bankId, setBankId] = useState(banks[0] ? String(banks[0].id) : "");
  const [toBankId, setToBankId] = useState("");
  const [cardId, setCardId] = useState(cards[0] ? String(cards[0].id) : "");
  const [parcelas, setParcelas] = useState("1");
  const [saving, setSaving] = useState(false);

  const kind = tipo === "income" ? "income" : "expense";
  const card = cards.find((c) => String(c.id) === cardId);
  const fatura = tipo === "card" && card ? invoiceMonthFor(card, date) : null;
  const value = parseBRL(amount);
  const nParcelas = Math.max(1, Math.min(48, Number(parcelas) || 1));
  const bankOptions = banks.map((b) => ({ value: String(b.id), label: b.name, icon: b.icon }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!description.trim() || !value || value <= 0) return toast.error("Preencha a descrição e um valor válido.");
    setSaving(true);
    try {
      if (tipo === "transfer") {
        if (!bankId || !toBankId) throw new Error("Escolha a conta de origem e a de destino.");
        await createTransfer({ description: description.trim(), amount: value, from_bank_id: Number(bankId), to_bank_id: Number(toBankId), occurred_on: date });
      } else if (tipo === "card") {
        if (!cardId) throw new Error("Escolha o cartão.");
        const input = { description: description.trim(), amount: value, type: "expense" as const, category_id: categoryId, bank_id: null, card_id: Number(cardId), is_card_payment: false, occurred_on: date };
        if (nParcelas > 1) await createInstallmentPurchase({ ...input, installments: nParcelas });
        else await createTransaction(input);
      } else {
        await createTransaction({ description: description.trim(), amount: value, type: tipo, category_id: categoryId, bank_id: bankId ? Number(bankId) : null, card_id: null, is_card_payment: false, occurred_on: date });
      }
      toast.success("Lançamento salvo.");
      router.refresh();
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form id="tx-form" onSubmit={submit} className="space-y-4" aria-busy={saving}>
      <PillTabs<Tipo>
        label="Tipo de lançamento"
        value={tipo}
        onChange={(v) => { setTipo(v); setCategoryId(null); }}
        items={[
          { value: "expense", label: "Despesa" },
          { value: "income", label: "Receita" },
          { value: "transfer", label: "Transferência" },
          { value: "card", label: "Compra no cartão" },
        ]}
      />
      <label className="block space-y-1.5">
        <span className={LABEL}>Descrição</span>
        <input className={GLASS_FIELD} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={tipo === "transfer" ? "Ex.: reserva" : "Ex.: mercado"} autoFocus />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5">
          <span className={LABEL}>{tipo === "card" && nParcelas > 1 ? "Valor da parcela" : "Valor"}</span>
          <MoneyInput value={amount} onChange={setAmount} />
        </label>
        <label className="block space-y-1.5">
          <span className={LABEL}>Data</span>
          <input type="date" className={GLASS_FIELD} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>

      {tipo === "transfer" ? (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5"><span className={LABEL}>De</span><SelectMenu value={bankId} options={bankOptions} onChange={setBankId} placeholder="Conta" /></div>
          <div className="space-y-1.5"><span className={LABEL}>Para</span><SelectMenu value={toBankId} options={bankOptions.filter((o) => o.value !== bankId)} onChange={setToBankId} placeholder="Conta" /></div>
        </div>
      ) : tipo === "card" ? (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
            <div className="space-y-1.5"><span className={LABEL}>Cartão</span><SelectMenu value={cardId} options={cards.map((c) => ({ value: String(c.id), label: c.name }))} onChange={setCardId} placeholder="Cartão" /></div>
            <label className="block space-y-1.5">
              <span className={LABEL}>Parcelas</span>
              <input type="number" min={1} max={48} className={GLASS_FIELD} value={parcelas} onChange={(e) => setParcelas(e.target.value)} />
            </label>
          </div>
          {fatura && (
            <p className="text-xs text-white/60">
              Cai na fatura de <span className="capitalize">{fatura}</span>
              {nParcelas > 1 && value > 0 ? `, ${nParcelas}x de ${formatBRL(value)} (total ${formatBRL(value * nParcelas)})` : ""}.
            </p>
          )}
        </>
      ) : (
        <div className="space-y-1.5"><span className={LABEL}>Conta</span><SelectMenu value={bankId} options={bankOptions} onChange={setBankId} placeholder="Conta" /></div>
      )}

      {tipo !== "transfer" && (
        <div className="space-y-1.5">
          <span className={LABEL}>Categoria</span>
          <CategorySelect value={categoryId} categories={categories} kind={kind} onChange={setCategoryId} />
        </div>
      )}
    </form>
  );
}
```
  Confira no `installmentInput` se o valor é da parcela ou o total (leia `createInstallmentPurchase` em `actions/finance.ts`); se for o total, troque o rótulo para "Valor total" e o texto da fatura para `nParcelas x de formatBRL(value / nParcelas)`. Confira o nome exato do retorno de `cycleWindow` (`start`/`end`) em `billing-cycle.ts`.

- [ ] **Step 3: `src/components/finance/transaction-sheet.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Trash2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, GLASS_FIELD, useConfirm, useSheetClose } from "@/components/immersive";
import {
  updateTransaction, deleteTransaction, deleteTransferGroup, deleteTransactionGroup, renameInstallmentGroup,
} from "@/lib/actions/finance";
import { reviewTransaction } from "@/lib/actions/review";
import { suggestPattern } from "@/lib/finance/rules";
import { formatBRL, parseBRL } from "@/lib/money";
import { formatDateBR } from "@/lib/dates";
import { MoneyInput } from "./money-input";
import { CategorySelect } from "./category-select";
import type { BankWithBalance, CardWithInvoice, Category, Transaction } from "@/types/finance";

const LABEL = "text-sm font-medium text-white/85";
const SOURCE: Record<Transaction["source"], string> = { manual: "Lançado à mão", ofx: "Importado de extrato", pluggy: "Chegou pelo Open Finance" };

/** Janela de um lançamento: ver, editar, revisar (com regra) e excluir. */
export function TransactionSheet({
  tx,
  all,
  categories,
  banks,
  cards,
  onClose,
}: {
  tx: Transaction;
  /** lançamentos do mês, para achar a outra perna da transferência */
  all: Transaction[];
  categories: Category[];
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  onClose: () => void;
}) {
  const pending = !tx.reviewed;
  const footerLabel = pending ? "Salvar e marcar revisado" : "Salvar";
  return (
    <GlassSheet
      title={tx.is_transfer ? "Transferência" : tx.is_card_payment ? "Pagamento de fatura" : "Lançamento"}
      onClose={onClose}
      footer={<Footer tx={tx} label={footerLabel} />}
    >
      <Body tx={tx} all={all} categories={categories} banks={banks} cards={cards} />
    </GlassSheet>
  );
}

function Footer({ tx, label }: { tx: Transaction; label: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const close = useSheetClose();
  async function remove() {
    const group = tx.transfer_group ?? tx.purchase_group;
    const msg = tx.transfer_group
      ? "Excluir a transferência (os dois lançamentos)?"
      : tx.purchase_group
        ? "Excluir a compra parcelada inteira (todas as parcelas)?"
        : `Excluir "${tx.description}"?`;
    if (!(await confirm({ title: "Excluir lançamento", message: msg, confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      if (tx.transfer_group) await deleteTransferGroup(tx.transfer_group);
      else if (tx.purchase_group && group) await deleteTransactionGroup(group);
      else await deleteTransaction(tx.id);
      toast.success("Lançamento excluído.");
      router.refresh();
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }
  if (tx.is_transfer) return <SheetFooter danger={{ label: "Excluir", icon: Trash2, onClick: remove }} primary={{ label: "Fechar", onClick: close }} />;
  return (
    <SheetFooter
      danger={{ label: "Excluir", icon: Trash2, onClick: remove }}
      secondary={{ label: "Cancelar" }}
      primary={{ label, icon: Check, type: "submit", form: "tx-edit" }}
    />
  );
}

function Body({ tx, all, categories, banks, cards }: { tx: Transaction; all: Transaction[]; categories: Category[]; banks: BankWithBalance[]; cards: CardWithInvoice[] }) {
  const router = useRouter();
  const close = useSheetClose();
  const [description, setDescription] = useState(tx.description);
  const [amount, setAmount] = useState(String(tx.amount).replace(".", ","));
  const [date, setDate] = useState(tx.occurred_on);
  const [categoryId, setCategoryId] = useState<number | null>(tx.category_id);
  const [ruleOn, setRuleOn] = useState(false);
  const [pattern, setPattern] = useState(suggestPattern(tx.description));
  const [saving, setSaving] = useState(false);

  const bank = banks.find((b) => b.id === tx.bank_id);
  const card = cards.find((c) => c.id === tx.card_id);
  const pending = !tx.reviewed;
  const canRule = pending && !tx.is_card_payment && categoryId !== null;

  if (tx.is_transfer) {
    const other = all.find((t) => t.transfer_group === tx.transfer_group && t.id !== tx.id);
    const from = banks.find((b) => b.id === (tx.type === "expense" ? tx.bank_id : other?.bank_id));
    const to = banks.find((b) => b.id === (tx.type === "expense" ? other?.bank_id : tx.bank_id));
    return (
      <div className="space-y-2 text-sm text-white/75">
        <p className="font-display text-3xl font-bold tabular-nums text-white">{formatBRL(Number(tx.amount))}</p>
        <p>{tx.description}</p>
        <p>De <b className="text-white">{from?.name ?? "?"}</b> para <b className="text-white">{to?.name ?? "?"}</b>, em {formatDateBR(tx.occurred_on)}.</p>
        <p className="text-xs text-white/55">Para mudar uma transferência, exclua e lance de novo.</p>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = parseBRL(amount);
    if (!description.trim() || !value || value <= 0) return toast.error("Preencha a descrição e um valor válido.");
    setSaving(true);
    try {
      await updateTransaction(tx.id, {
        description: description.trim(), amount: value, type: tx.type, category_id: categoryId,
        bank_id: tx.bank_id, card_id: tx.card_id, is_card_payment: tx.is_card_payment, occurred_on: date,
      });
      if (pending) {
        const { applied } = await reviewTransaction(tx.id, categoryId, canRule && ruleOn ? pattern : null);
        toast.success(applied > 0 ? `Revisado. A regra também categorizou ${applied} outro(s).` : "Revisado.");
      } else toast.success("Lançamento salvo.");
      router.refresh();
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  async function rename() {
    if (!tx.purchase_group) return;
    const novo = window.prompt("Novo nome da compra (todas as parcelas):", description.replace(/\s*\(\d+\/\d+\)\s*$/, ""));
    if (!novo?.trim()) return;
    try {
      await renameInstallmentGroup(tx.purchase_group, novo.trim());
      router.refresh();
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao renomear");
    }
  }

  return (
    <form id="tx-edit" onSubmit={submit} className="space-y-4" aria-busy={saving}>
      <p className="text-xs text-white/60">
        {SOURCE[tx.source]}
        {bank ? ` · ${bank.name}` : card ? ` · ${card.name}` : ""}
        {tx.installments > 1 ? ` · parcela ${tx.installment_no}/${tx.installments}` : ""}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5"><span className={LABEL}>Valor</span><MoneyInput value={amount} onChange={setAmount} /></label>
        <label className="block space-y-1.5"><span className={LABEL}>Data</span><input type="date" className={GLASS_FIELD} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      <label className="block space-y-1.5"><span className={LABEL}>Descrição</span><input className={GLASS_FIELD} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      {!tx.is_card_payment && (
        <div className="space-y-1.5">
          <span className={LABEL}>Categoria</span>
          <CategorySelect value={categoryId} categories={categories} kind={tx.type} onChange={setCategoryId} />
        </div>
      )}
      {canRule && (
        <div className="space-y-2 rounded-2xl bg-white/8 p-3">
          <label className="flex items-center gap-2 text-sm text-white/85">
            <input type="checkbox" checked={ruleOn} onChange={(e) => setRuleOn(e.target.checked)} className="h-4 w-4 accent-white" />
            Sempre usar esta categoria quando a descrição tiver:
          </label>
          <input className={GLASS_FIELD} value={pattern} onChange={(e) => setPattern(e.target.value)} disabled={!ruleOn} aria-label="Texto da regra" />
        </div>
      )}
      {tx.purchase_group && (
        <button type="button" onClick={rename} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-white/75 hover:bg-white/10 hover:text-white">
          <Pencil className="h-3.5 w-3.5" /> Renomear a compra parcelada
        </button>
      )}
    </form>
  );
}
```
  Confira a assinatura real de `useConfirm()` (`confirm-dialog.tsx`: nomes `title`, `message`, `confirmLabel`, `tone`) e de `renameInstallmentGroup` (o título pode ser sem o sufixo "(x/y)"; leia o action).

- [ ] **Step 4: `src/components/finance/transactions-view.tsx`**

```tsx
"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, CreditCard, Check, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { GlassCard, GlassEmpty, ListRow, PillTabs, SearchField } from "@/components/immersive";
import { SelectMenu } from "@/components/ui/select-menu";
import { EntityIcon } from "@/components/ui/entity-icon";
import { markReviewed } from "@/lib/actions/review";
import { formatBRL } from "@/lib/money";
import { formatDateBR } from "@/lib/dates";
import { normalizeText } from "@/lib/finance/text";
import { cn } from "@/lib/utils";
import { financeHref } from "./finance-tabs";
import { TransactionSheet } from "./transaction-sheet";
import type { BankStatement } from "@/lib/data/finance";
import type { BankWithBalance, CardWithInvoice, Category, Transaction } from "@/types/finance";

type Pill = "all" | "review";

/** Aba Lançamentos: lista única por dia, com filtros de conta/cartão e categoria, e a revisão. */
export function TransactionsView({
  transactions,
  pending,
  categories,
  banks,
  cards,
  statement,
  conta,
  offset,
}: {
  transactions: Transaction[];
  pending: Transaction[];
  categories: Category[];
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  /** extrato da conta filtrada (b<id>), para o saldo do fim do dia */
  statement: BankStatement | null;
  /** "b<id>" (conta) ou "c<id>" (cartão) */
  conta: string | null;
  offset: number;
}) {
  const router = useRouter();
  const [pill, setPill] = useState<Pill>(pending.length > 0 && transactions.length === 0 ? "review" : "all");
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("");
  const [open, setOpen] = useState<Transaction | null>(null);

  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const bankId = conta?.startsWith("b") ? Number(conta.slice(1)) : null;
  const cardId = conta?.startsWith("c") ? Number(conta.slice(1)) : null;

  const shown = useMemo(() => {
    const q = normalizeText(search);
    return (pill === "review" ? pending : transactions).filter((t) => {
      if (bankId !== null && t.bank_id !== bankId) return false;
      if (cardId !== null && t.card_id !== cardId) return false;
      // transferência aparece uma vez (a perna de saída), salvo com uma conta filtrada
      if (t.is_transfer && bankId === null && t.type !== "expense") return false;
      if (cat === "none" && t.category_id !== null) return false;
      if (cat && cat !== "none" && String(t.category_id) !== cat) return false;
      if (q && !normalizeText(t.description).includes(q)) return false;
      return true;
    });
  }, [pill, pending, transactions, bankId, cardId, cat, search]);

  const days = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const t of shown) map.set(t.occurred_on, [...(map.get(t.occurred_on) ?? []), t]);
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [shown]);

  const endBalance = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of statement?.days ?? []) if (d.entries[0]) m.set(d.date, d.entries[0].balance);
    return m;
  }, [statement]);

  const contaOptions = [
    { value: "", label: "Todas as contas e cartões" },
    ...banks.map((b) => ({ value: `b${b.id}`, label: b.name, icon: b.icon })),
    ...cards.map((c) => ({ value: `c${c.id}`, label: `Cartão ${c.name}` })),
  ];
  const catOptions = [
    { value: "", label: "Todas as categorias" },
    { value: "none", label: "Sem categoria" },
    ...categories.map((c) => ({ value: String(c.id), label: c.name, icon: c.icon })),
  ];

  async function review(ids: number[]) {
    try {
      await markReviewed(ids);
      toast.success(ids.length > 1 ? `${ids.length} lançamentos revisados.` : "Revisado.");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao revisar");
    }
  }

  function origin(t: Transaction): string {
    if (t.is_transfer) {
      const other = transactions.find((x) => x.transfer_group === t.transfer_group && x.id !== t.id);
      const a = banks.find((b) => b.id === t.bank_id)?.name ?? "?";
      const b = banks.find((x) => x.id === other?.bank_id)?.name ?? "?";
      return t.type === "expense" ? `De ${a} para ${b}` : `De ${b} para ${a}`;
    }
    const where = t.card_id ? `Cartão ${cards.find((c) => c.id === t.card_id)?.name ?? ""}` : banks.find((b) => b.id === t.bank_id)?.name ?? "";
    return t.installments > 1 ? `${where} · parcela ${t.installment_no}/${t.installments}` : where;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <PillTabs<Pill>
          label="Filtro de revisão"
          value={pill}
          onChange={setPill}
          items={[
            { value: "all", label: "Todos" },
            { value: "review", label: "Para revisar", count: pending.length },
          ]}
        />
        <SearchField value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar lançamento" className="md:max-w-xs md:flex-1" />
        <div className="grid grid-cols-2 gap-2 md:flex md:flex-1 md:justify-end">
          <SelectMenu value={conta ?? ""} options={contaOptions} onChange={(v) => router.push(financeHref("lancamentos", offset, v ? { conta: v } : {}))} className="md:w-52" />
          <SelectMenu value={cat} options={catOptions} onChange={setCat} className="md:w-48" />
        </div>
      </div>

      {pill === "review" && pending.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-sky-400/10 px-4 py-2.5 text-sm text-sky-100">
          <span>Toque num lançamento para confirmar a categoria e criar uma regra.</span>
          <button type="button" onClick={() => review(pending.map((t) => t.id))} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25">
            <CheckCheck className="h-3.5 w-3.5" /> Marcar tudo como revisado
          </button>
        </div>
      )}

      {days.length === 0 ? (
        <GlassCard body="none">
          <GlassEmpty lottie="/lottie/empty-finance.lottie" text={pill === "review" ? "Nada para revisar." : "Nenhum lançamento encontrado."} />
        </GlassCard>
      ) : (
        days.map(([date, list]) => {
          const dayTotal = list
            .filter((t) => !t.is_transfer && !t.is_card_payment)
            .reduce((s, t) => s + (t.type === "income" ? 1 : -1) * Number(t.amount), 0);
          const bal = endBalance.get(date);
          return (
            <GlassCard
              key={date}
              title={<span className="text-sm">{formatDateBR(date)}</span>}
              headerRight={
                <span className="text-xs tabular-nums text-white/60">
                  {formatBRL(dayTotal)}
                  {bal !== undefined && pill === "all" ? ` · saldo ${formatBRL(bal)}` : ""}
                </span>
              }
              body="list"
            >
              {list.map((t) => {
                const c = t.category_id ? catById.get(t.category_id) : undefined;
                const isPending = !t.reviewed;
                return (
                  <ListRow
                    key={t.id}
                    onClick={() => setOpen(t)}
                    leading={
                      <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-white">
                        {t.is_transfer ? <ArrowLeftRight className="h-4 w-4" /> : t.is_card_payment ? <CreditCard className="h-4 w-4" /> : <EntityIcon value={c?.icon ?? "tag"} size={16} />}
                        {isPending && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-sky-400 ring-2 ring-black/30" aria-label="Para revisar" />}
                      </span>
                    }
                    title={t.description}
                    meta={
                      <>
                        {t.is_transfer ? "Transferência" : t.is_card_payment ? "Pagamento de fatura" : isPending && c ? `regra: ${c.name}` : c?.name ?? "Sem categoria"}
                        {" · "}
                        {origin(t)}
                      </>
                    }
                    trailing={
                      <div className="flex items-center gap-2">
                        {isPending && (
                          <button type="button" onClick={(e) => { e.stopPropagation(); review([t.id]); }} className="hidden items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/25 sm:inline-flex">
                            <Check className="h-3.5 w-3.5" /> Revisado
                          </button>
                        )}
                        <span className={cn("text-sm font-semibold tabular-nums", t.type === "income" && !t.is_transfer ? "text-emerald-300" : "text-white")}>
                          {t.type === "income" ? "+" : "-"}{formatBRL(Number(t.amount))}
                        </span>
                      </div>
                    }
                  />
                );
              })}
            </GlassCard>
          );
        })
      )}

      {open && <TransactionSheet tx={open} all={transactions} categories={categories} banks={banks} cards={cards} onClose={() => setOpen(null)} />}
    </div>
  );
}
```
  `ListRow.trailingInteractive` já vale `true` por padrão (o clique no trailing não abre a linha); o `stopPropagation` no botão é só reforço. No celular o botão "Revisado" fica escondido (`sm:inline-flex`): a revisão acontece pela janela ou por "Marcar tudo".

- [ ] **Step 5: Página e topo.** Em `page.tsx`:
  - importe `getBankStatement` e `TransactionsView`;
  - no ramo `aba === "lancamentos"`:
    ```tsx
    const conta = sp.conta && /^[bc]\d+$/.test(sp.conta) ? sp.conta : null;
    const statement = conta?.startsWith("b")
      ? await getBankStatement(Number(conta.slice(1)), year, month).catch(() => null)
      : null;
    body = (
      <TransactionsView
        transactions={data.monthTransactions}
        pending={pending}
        categories={data.categories}
        banks={data.banks}
        cards={data.cards}
        statement={statement}
        conta={conta}
        offset={offset}
      />
    );
    ```
  - `getFinanceData` ordena `monthTransactions`? Confira; a lista agrupa por dia de qualquer forma.
  Em `finance-header.tsx`, renderize `{newOpen && <TransactionFormSheet banks={banks} cards={cards} categories={categories} defaultDate={defaultDate} onClose={() => setNewOpen(false)} />}` e volte o botão para `setNewOpen(true)`. Acrescente a prop `defaultDate: string` ao `FinanceHeader`. Na página, logo depois de `label`, crie `const defaultDate = offset === 0 ? today : year + "-" + String(month).padStart(2, "0") + "-01";` (pode escrever com template string) e passe ao topo; a Task 8 também usa essa variável.

- [ ] **Step 6: Apagar o que saiu.** `git rm src/components/finance/transactions-section.tsx src/components/finance/statement.tsx src/components/finance/statement-account-select.tsx src/components/finance/categorization-queue.tsx`. `rg "transactions-section|statement-account-select|categorization-queue|finance/statement\"" src` sem resultado.

- [ ] **Step 7: Verificar e commitar.** `npm run build`; varredura de travessões.

```bash
git add -A src
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): aba Lancamentos com revisao, regras e novo lancamento no vidro

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Contas e cartões

**Files:**
- Create: `src/components/finance/accounts-view.tsx`, `src/components/finance/account-sheet.tsx`, `src/components/finance/card-sheet.tsx`, `src/components/finance/pay-invoice-sheet.tsx`
- Modify: `card-manager.tsx` (`CardForm` em `GlassSheet`), `connect-bank.tsx`, `pluggy-connections.tsx`, `card-invoice-rows.tsx`, `card-installments.tsx`, `card-forecast.tsx`, `src/app/(app)/financas/page.tsx`
- Delete: `card-wallet.tsx`, `card-art.tsx`, `cards-card.tsx`, `accounts-card.tsx`, `accounts-summary.tsx`, `card-detail.tsx`, `card-detail-actions.tsx`

**Interfaces:**
- Consumes: `invoiceStatus` (Task 2); `getBillsMonth` (Task 4); `getPluggyItems` (`@/lib/data/pluggy`), `syncPluggyItem` (`@/lib/actions/pluggy`); `createBank`, `updateBank`, `deleteBank`, `deleteCard`, `createTransaction` (Task 3: devolve `{ id }`); `buildInstallmentGroups`, `buildCardForecast`; `financeHref` (Task 5); `ImportModal`.
- Produces:
  - `AccountsView({ banks, cards, categories, pluggyItems, pluggyEnabled, cardPayments, invoiceRowsByCardId, installmentGroupsByCard, forecastByCard, offset })`
  - `PayInvoiceSheet({ card, banks, defaultAmount, onClose })` (a Task 8 usa)
  - `BankFormSheet({ bank?, onClose })` exportado de `account-sheet.tsx`

- [ ] **Step 1: Restyles dirigidos.** Leia cada arquivo antes; troque só aparência e o contêiner, sem mudar a lógica:
  - `card-manager.tsx`: o `CardForm` troca `Modal` por `GlassSheet` (título "Novo cartão" ou "Editar cartão"), com `SheetFooter` (`secondary` Cancelar, `primary` Salvar `type="submit" form="card-form"`); o `<form>` ganha `id="card-form"`; campos com `GLASS_FIELD` e rótulos `text-sm font-medium text-white/85`. Se o arquivo exportar também um `CardManager` (lista antiga), apague essa parte se `rg "CardManager\b" src` não mostrar outro uso.
  - `connect-bank.tsx` e `pluggy-connections.tsx`: `Modal` vira `GlassSheet`; botões no padrão `HERO_GLASS`/`HERO_SOLID`; confirmações por `useConfirm()`; classes de tema claro trocadas pelas do vidro. O widget da Pluggy continua igual.
  - `card-invoice-rows.tsx`, `card-installments.tsx`, `card-forecast.tsx`: viram blocos para dentro da janela do cartão. Título de seção `text-xs font-semibold uppercase tracking-wider text-white/55`, linhas no padrão `ListRow` (ou o mesmo espaçamento dele), valores `tabular-nums text-white`, texto secundário `text-white/60`, sem `bg-card`/`border-border`; `confirm()`/`prompt()` do navegador trocados por `useConfirm()` onde houver exclusão. Props não mudam.
  Varredura: `rg "bg-card|bg-popover|bg-muted|bg-accent|bg-primary|border-border|text-muted-foreground|text-primary|ui/modal" src/components/finance/card-manager.tsx src/components/finance/connect-bank.tsx src/components/finance/pluggy-connections.tsx src/components/finance/card-invoice-rows.tsx src/components/finance/card-installments.tsx src/components/finance/card-forecast.tsx` sem resultado.

- [ ] **Step 2: `src/components/finance/pay-invoice-sheet.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, GLASS_FIELD, useSheetClose } from "@/components/immersive";
import { SelectMenu } from "@/components/ui/select-menu";
import { createTransaction } from "@/lib/actions/finance";
import { todayISO } from "@/lib/dates";
import { parseBRL } from "@/lib/money";
import { MoneyInput } from "./money-input";
import type { BankWithBalance, CardWithInvoice } from "@/types/finance";

const LABEL = "text-sm font-medium text-white/85";

/** Pagar a fatura: tira da conta e quita o cartão (is_card_payment). Não entra em "Saiu". */
export function PayInvoiceSheet({
  card,
  banks,
  defaultAmount,
  onClose,
}: {
  card: CardWithInvoice;
  banks: BankWithBalance[];
  defaultAmount: number;
  onClose: () => void;
}) {
  return (
    <GlassSheet title={`Pagar fatura ${card.name}`} onClose={onClose} footer={<SheetFooter secondary={{ label: "Cancelar" }} primary={{ label: "Pagar", icon: Check, type: "submit", form: "pay-invoice" }} />}>
      <Form card={card} banks={banks} defaultAmount={defaultAmount} />
    </GlassSheet>
  );
}

function Form({ card, banks, defaultAmount }: { card: CardWithInvoice; banks: BankWithBalance[]; defaultAmount: number }) {
  const router = useRouter();
  const close = useSheetClose();
  const [amount, setAmount] = useState(defaultAmount > 0 ? defaultAmount.toFixed(2).replace(".", ",") : "");
  const [bankId, setBankId] = useState(String(card.bank_id ?? banks[0]?.id ?? ""));
  const [date, setDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = parseBRL(amount);
    if (!value || value <= 0) return toast.error("Informe um valor válido.");
    if (!bankId) return toast.error("Escolha a conta que paga a fatura.");
    setSaving(true);
    try {
      await createTransaction({
        description: `Pagamento fatura ${card.name}`, amount: value, type: "expense", category_id: null,
        bank_id: Number(bankId), card_id: card.id, is_card_payment: true, occurred_on: date,
      });
      toast.success("Fatura paga.");
      router.refresh();
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao pagar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form id="pay-invoice" onSubmit={submit} className="space-y-4" aria-busy={saving}>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5"><span className={LABEL}>Valor</span><MoneyInput value={amount} onChange={setAmount} /></label>
        <label className="block space-y-1.5"><span className={LABEL}>Data</span><input type="date" className={GLASS_FIELD} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      <div className="space-y-1.5">
        <span className={LABEL}>Pagar com</span>
        <SelectMenu value={bankId} options={banks.map((b) => ({ value: String(b.id), label: b.name, icon: b.icon }))} onChange={setBankId} placeholder="Conta" />
      </div>
      <p className="text-xs text-white/55">O pagamento tira o dinheiro da conta e quita o cartão. O gasto já contou nas compras.</p>
    </form>
  );
}
```

- [ ] **Step 3: `src/components/finance/account-sheet.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Trash2, RefreshCw, Upload, List } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, GLASS_FIELD, HERO_GLASS, useConfirm, useSheetClose } from "@/components/immersive";
import { IconPicker } from "@/components/ui/icon-picker";
import { EntityIcon } from "@/components/ui/entity-icon";
import { createBank, updateBank, deleteBank } from "@/lib/actions/finance";
import { syncPluggyItem } from "@/lib/actions/pluggy";
import { formatBRL, parseBRL } from "@/lib/money";
import { formatDateBR } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { MoneyInput } from "./money-input";
import type { BankWithBalance } from "@/types/finance";

const LABEL = "text-sm font-medium text-white/85";

/** Janela da conta: saldo, origem e ações. */
export function AccountSheet({
  bank,
  onClose,
  onEdit,
  onImport,
  onStatement,
}: {
  bank: BankWithBalance;
  onClose: () => void;
  onEdit: () => void;
  onImport: () => void;
  onStatement: () => void;
}) {
  return (
    <GlassSheet title={bank.name} onClose={onClose} footer={<AccountFooter bank={bank} onEdit={onEdit} />}>
      <AccountBody bank={bank} onImport={onImport} onStatement={onStatement} />
    </GlassSheet>
  );
}

function AccountFooter({ bank, onEdit }: { bank: BankWithBalance; onEdit: () => void }) {
  const router = useRouter();
  const confirm = useConfirm();
  const close = useSheetClose();
  async function remove() {
    if (!(await confirm({ title: "Excluir conta", message: `Excluir "${bank.name}"? Os lançamentos dela ficam sem conta.`, confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      await deleteBank(bank.id);
      toast.success("Conta excluída.");
      router.refresh();
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }
  return <SheetFooter danger={{ label: "Excluir", icon: Trash2, onClick: remove }} primary={{ label: "Editar", icon: Pencil, onClick: onEdit }} />;
}

function AccountBody({ bank, onImport, onStatement }: { bank: BankWithBalance; onImport: () => void; onStatement: () => void }) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  async function sync() {
    if (!bank.pluggy_item_id) return;
    setSyncing(true);
    try {
      await syncPluggyItem(bank.pluggy_item_id);
      toast.success("Conta sincronizada.");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao sincronizar");
    } finally {
      setSyncing(false);
    }
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center overflow-hidden rounded-full bg-white/10"><EntityIcon value={bank.icon} fallback="bank" size={22} /></span>
        <div>
          <p className="font-display text-3xl font-bold tabular-nums text-white">{formatBRL(bank.balance)}</p>
          <p className="text-xs text-white/60">
            {bank.is_auto ? `Automática (Open Finance)${bank.last_synced_at ? `, sincronizada em ${formatDateBR(bank.last_synced_at.slice(0, 10))}` : ""}` : "Manual"}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onStatement} className={HERO_GLASS}><List className="h-4 w-4" /> Ver lançamentos</button>
        {bank.pluggy_item_id ? (
          <button type="button" onClick={sync} disabled={syncing} className={cn(HERO_GLASS, "disabled:opacity-50")}><RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} /> {syncing ? "Sincronizando" : "Sincronizar"}</button>
        ) : (
          <button type="button" onClick={onImport} className={HERO_GLASS}><Upload className="h-4 w-4" /> Importar extrato</button>
        )}
      </div>
    </div>
  );
}

/** Nova conta ou editar conta (nome, ícone ou logo do banco, saldo inicial). */
export function BankFormSheet({ bank, onClose }: { bank?: BankWithBalance; onClose: () => void }) {
  return (
    <GlassSheet title={bank ? "Editar conta" : "Nova conta"} onClose={onClose} footer={<SheetFooter secondary={{ label: "Cancelar" }} primary={{ label: "Salvar", icon: Check, type: "submit", form: "bank-form" }} />}>
      <BankForm bank={bank} />
    </GlassSheet>
  );
}

function BankForm({ bank }: { bank?: BankWithBalance }) {
  const router = useRouter();
  const close = useSheetClose();
  const [name, setName] = useState(bank?.name ?? "");
  const [icon, setIcon] = useState(bank?.icon ?? "");
  const [opening, setOpening] = useState(bank ? String(bank.opening_balance).replace(".", ",") : "");
  const [saving, setSaving] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return toast.error("Dê um nome à conta.");
    setSaving(true);
    try {
      const input = { name: name.trim(), icon: icon || "landmark", opening_balance: parseBRL(opening) || 0 };
      if (bank) await updateBank(bank.id, input);
      else await createBank(input);
      toast.success("Conta salva.");
      router.refresh();
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }
  return (
    <form id="bank-form" onSubmit={submit} className="space-y-4" aria-busy={saving}>
      <label className="block space-y-1.5"><span className={LABEL}>Nome</span><input className={GLASS_FIELD} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Inter" autoFocus /></label>
      <div className="space-y-1.5"><span className={LABEL}>Ícone ou banco</span><IconPicker value={icon} onChange={setIcon} withBanks fallback="bank" /></div>
      <label className="block space-y-1.5"><span className={LABEL}>Saldo inicial</span><MoneyInput value={opening} onChange={setOpening} /></label>
    </form>
  );
}
```
  Confira os campos aceitos por `bankInput`/`updateBank` (hoje: `name`, `icon`, `opening_balance`). Em conta automática, `opening_balance` pode ser recalculado pela sincronização; se `accounts-summary.tsx` esconde esse campo em conta automática, faça o mesmo.

- [ ] **Step 4: `src/components/finance/card-sheet.tsx`**

```tsx
"use client";

import { useRouter } from "next/navigation";
import { Pencil, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, HERO_SOLID, useConfirm, useSheetClose } from "@/components/immersive";
import { deleteCard } from "@/lib/actions/finance";
import { formatBRL } from "@/lib/money";
import { formatDateBR } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { InvoiceEstado } from "@/lib/finance/invoice-status";
import type { CardWithInvoice } from "@/types/finance";

const ESTADO: Record<InvoiceEstado, { label: string; cls: string }> = {
  aberta: { label: "Aberta", cls: "bg-sky-400/15 text-sky-200" },
  fechada: { label: "Fechada", cls: "bg-amber-400/15 text-amber-200" },
  paga: { label: "Paga", cls: "bg-emerald-400/15 text-emerald-200" },
  vazia: { label: "Sem gastos", cls: "bg-white/10 text-white/70" },
};

/** Janela grande do cartão: fatura, compras, parcelas, próximas faturas e ações. */
export function CardSheet({
  card,
  estado,
  pago,
  onClose,
  onPay,
  onEdit,
  children,
}: {
  card: CardWithInvoice;
  estado: InvoiceEstado;
  pago: number;
  onClose: () => void;
  onPay: () => void;
  onEdit: () => void;
  /** CardInvoiceRows, CardInstallments e CardForecast, montados por quem abre */
  children: React.ReactNode;
}) {
  return (
    <GlassSheet title={`Cartão ${card.name}`} size="lg" onClose={onClose} footer={<Footer card={card} onEdit={onEdit} />}>
      <div className="space-y-6">
        <div className="rounded-2xl bg-white/8 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-white/60">Fatura atual</p>
              <p className="font-display text-3xl font-bold tabular-nums text-white">{formatBRL(card.fatura_mes)}</p>
              <p className="mt-1 text-xs text-white/60">
                {card.cycle_end ? `Fecha ${formatDateBR(card.cycle_end)}` : "Sem dia de fechamento"}
                {card.cycle_due ? ` · vence ${formatDateBR(card.cycle_due)}` : ""}
                {pago > 0 && estado !== "paga" ? ` · pago ${formatBRL(pago)}` : ""}
              </p>
            </div>
            <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", ESTADO[estado].cls)}>{ESTADO[estado].label}</span>
          </div>
          <div className="mt-4">
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-white/80" style={{ width: `${card.credit_limit > 0 ? Math.min(100, (card.utilizado_total / card.credit_limit) * 100) : 0}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-white/60">Disponível {formatBRL(card.disponivel)} de {formatBRL(card.credit_limit)}</p>
          </div>
          {estado !== "paga" && estado !== "vazia" && (
            <button type="button" onClick={onPay} className={cn(HERO_SOLID, "mt-4")}><Wallet className="h-4 w-4" /> Pagar fatura</button>
          )}
        </div>
        {children}
      </div>
    </GlassSheet>
  );
}

function Footer({ card, onEdit }: { card: CardWithInvoice; onEdit: () => void }) {
  const router = useRouter();
  const confirm = useConfirm();
  const close = useSheetClose();
  async function remove() {
    if (!(await confirm({ title: "Excluir cartão", message: `Excluir o cartão "${card.name}"? Essa ação não pode ser desfeita.`, confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      await deleteCard(card.id);
      toast.success("Cartão excluído.");
      router.refresh();
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }
  return <SheetFooter danger={{ label: "Excluir", icon: Trash2, onClick: remove }} primary={{ label: "Editar cartão", icon: Pencil, onClick: onEdit }} />;
}
```

- [ ] **Step 5: `src/components/finance/accounts-view.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Link2 } from "lucide-react";
import { GlassCard, GlassEmpty, ListRow, HERO_GLASS } from "@/components/immersive";
import { EntityIcon } from "@/components/ui/entity-icon";
import { formatBRL } from "@/lib/money";
import { formatDateBR } from "@/lib/dates";
import { invoiceStatus } from "@/lib/finance/invoice-status";
import { cn } from "@/lib/utils";
import { financeHref } from "./finance-tabs";
import { AccountSheet, BankFormSheet } from "./account-sheet";
import { CardSheet } from "./card-sheet";
import { PayInvoiceSheet } from "./pay-invoice-sheet";
import { CardForm } from "./card-manager";
import { CardInvoiceRows } from "./card-invoice-rows";
import { CardInstallments } from "./card-installments";
import { CardForecast } from "./card-forecast";
import { ConnectBank } from "./connect-bank";
import { PluggyConnections } from "./pluggy-connections";
import { ImportModal } from "./import-modal";
import type { InstallmentGroup } from "@/lib/finance/installments";
import type { ForecastRow } from "@/lib/finance/forecast";
import type { BankWithBalance, CardWithInvoice, Category, PluggyItem, Transaction } from "@/types/finance";

type Open =
  | { kind: "bank"; bank: BankWithBalance }
  | { kind: "bank-form"; bank?: BankWithBalance }
  | { kind: "card"; card: CardWithInvoice }
  | { kind: "card-form"; card?: CardWithInvoice }
  | { kind: "pay"; card: CardWithInvoice; amount: number }
  | { kind: "import" }
  | null;

export function AccountsView({
  banks,
  cards,
  categories,
  pluggyItems,
  pluggyEnabled,
  cardPayments,
  invoiceRowsByCardId,
  installmentGroupsByCard,
  forecastByCard,
  offset,
}: {
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  categories: Category[];
  pluggyItems: PluggyItem[];
  pluggyEnabled: boolean;
  cardPayments: Transaction[];
  invoiceRowsByCardId: Record<number, Transaction[]>;
  installmentGroupsByCard: Record<number, InstallmentGroup[]>;
  forecastByCard: Record<number, ForecastRow[]>;
  offset: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<Open>(null);
  const total = banks.reduce((s, b) => s + b.balance, 0);
  const status = (c: CardWithInvoice) => invoiceStatus(c, cardPayments.filter((t) => t.card_id === c.id));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <GlassCard
        title="Contas"
        headerRight={<span className="text-sm font-semibold tabular-nums text-white">{formatBRL(total)}</span>}
        body="list"
      >
        {banks.length === 0 ? (
          <GlassEmpty lottie="/lottie/empty-finance.lottie" text="Nenhuma conta ainda." />
        ) : (
          banks.map((b) => (
            <ListRow
              key={b.id}
              onClick={() => setOpen({ kind: "bank", bank: b })}
              leading={<span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-white/10"><EntityIcon value={b.icon} fallback="bank" size={18} /></span>}
              title={b.name}
              meta={b.is_auto ? `Automática${b.last_synced_at ? ` · ${formatDateBR(b.last_synced_at.slice(0, 10))}` : ""}` : "Manual"}
              trailing={<span className={cn("text-sm font-semibold tabular-nums", b.balance < 0 ? "text-red-300" : "text-white")}>{formatBRL(b.balance)}</span>}
            />
          ))
        )}
        <div className="flex flex-wrap gap-2 px-2 pb-2 pt-3">
          <button type="button" onClick={() => setOpen({ kind: "bank-form" })} className={HERO_GLASS}><Plus className="h-4 w-4" /> Nova conta</button>
          {pluggyEnabled && <ConnectBank />}
        </div>
        {pluggyEnabled && pluggyItems.length > 0 && <div className="px-2 pb-2"><PluggyConnections items={pluggyItems} /></div>}
      </GlassCard>

      <GlassCard title="Cartões" body="list">
        {cards.length === 0 ? (
          <GlassEmpty lottie="/lottie/empty-finance.lottie" text="Nenhum cartão ainda." />
        ) : (
          cards.map((c) => {
            const st = status(c);
            const usedPct = c.credit_limit > 0 ? Math.min(100, (c.utilizado_total / c.credit_limit) * 100) : 0;
            const bankIcon = banks.find((b) => b.id === c.bank_id)?.icon;
            return (
              <ListRow
                key={c.id}
                onClick={() => setOpen({ kind: "card", card: c })}
                leading={<span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-white/10"><EntityIcon value={bankIcon ?? "credit-card"} fallback="bank" size={18} /></span>}
                title={c.name}
                meta={
                  <span className="flex flex-col gap-1">
                    <span>{st.estado === "paga" ? "Fatura paga" : c.cycle_due ? `Vence ${formatDateBR(c.cycle_due)}` : "Sem vencimento"}</span>
                    <span className="flex items-center gap-2">
                      <span className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-white/75" style={{ width: `${usedPct}%` }} /></span>
                      <span className="text-[11px]">disp. {formatBRL(c.disponivel)}</span>
                    </span>
                  </span>
                }
                trailing={<span className="text-sm font-semibold tabular-nums text-white">{formatBRL(c.fatura_mes)}</span>}
              />
            );
          })
        )}
        <div className="px-2 pb-2 pt-3">
          <button type="button" onClick={() => setOpen({ kind: "card-form" })} className={HERO_GLASS}><Plus className="h-4 w-4" /> Novo cartão</button>
        </div>
      </GlassCard>

      {open?.kind === "bank" && (
        <AccountSheet
          bank={open.bank}
          onClose={() => setOpen(null)}
          onEdit={() => setOpen({ kind: "bank-form", bank: open.bank })}
          onImport={() => setOpen({ kind: "import" })}
          onStatement={() => router.push(financeHref("lancamentos", offset, { conta: `b${open.bank.id}` }))}
        />
      )}
      {open?.kind === "bank-form" && <BankFormSheet bank={open.bank} onClose={() => setOpen(null)} />}
      {open?.kind === "card" && (() => {
        const st = status(open.card);
        return (
          <CardSheet
            card={open.card}
            estado={st.estado}
            pago={st.pago}
            onClose={() => setOpen(null)}
            onPay={() => setOpen({ kind: "pay", card: open.card, amount: Math.max(open.card.fatura_mes - st.pago, 0) })}
            onEdit={() => setOpen({ kind: "card-form", card: open.card })}
          >
            <CardInvoiceRows
              transactions={invoiceRowsByCardId[open.card.id] ?? []}
              categories={categories}
              janela={open.card.cycle_start && open.card.cycle_end ? { start: open.card.cycle_start, end: open.card.cycle_end } : null}
            />
            <CardInstallments groups={installmentGroupsByCard[open.card.id] ?? []} />
            <CardForecast rows={forecastByCard[open.card.id] ?? []} />
          </CardSheet>
        );
      })()}
      {open?.kind === "card-form" && <CardForm banks={banks} card={open.card} onClose={() => setOpen(null)} />}
      {open?.kind === "pay" && <PayInvoiceSheet card={open.card} banks={banks} defaultAmount={open.amount} onClose={() => setOpen(null)} />}
      {open?.kind === "import" && <ImportModal banks={banks} cards={cards} categories={categories} onClose={() => setOpen(null)} />}
    </div>
  );
}
```
  Abrir uma janela a partir de outra troca o estado `open` sem a animação de saída da primeira; é o comportamento aceito nas outras áreas. Se `ConnectBank` não renderiza o próprio botão, adapte (leia o arquivo). Confira o valor de ícone de cartão aceito por `EntityIcon` (catálogo).

- [ ] **Step 6: Página.** No ramo `aba === "contas"` de `page.tsx`:
  ```tsx
  const [pluggyItems, cardPayments, installmentRows, billsMonth] = await Promise.all([
    getPluggyItems().catch(() => []),
    getCardPayments(year, month).catch(() => []),
    getInstallmentRows().catch(() => []),
    getBillsMonth(year, month, today),
  ]);
  const monthEnd = monthBounds(year, month).end;
  const installmentGroupsByCard = buildInstallmentGroups(
    installmentRows,
    Object.fromEntries(data.cards.map((c) => [c.id, c.cycle_end ?? monthEnd]))
  );
  // contas mensais pagas no cartão entram na previsão das próximas faturas (antes: assinaturas)
  const monthlyOnCard = billsMonth.bills
    .filter((b) => b.repeat === "monthly" && b.type === "expense" && b.card_id)
    .map((b) => ({ amount: b.amount, billing_day: Number(b.due_date.slice(8, 10)), card_id: b.card_id, active: b.active }));
  const forecastByCard = Object.fromEntries(
    data.cards.map((c) => [c.id, buildCardForecast(c.id, c.closing_day, c.due_day, installmentRows, monthlyOnCard, year, month)])
  );
  body = (
    <AccountsView
      banks={data.banks}
      cards={data.cards}
      categories={data.categories}
      pluggyItems={pluggyItems}
      pluggyEnabled={pluggyConfigurada()}
      cardPayments={cardPayments}
      invoiceRowsByCardId={data.invoiceRowsByCardId}
      installmentGroupsByCard={installmentGroupsByCard}
      forecastByCard={forecastByCard}
      offset={offset}
    />
  );
  ```
  Imports: `getCardPayments`, `getInstallmentRows` (`@/lib/data/finance`), `getPluggyItems` (`@/lib/data/pluggy`), `getBillsMonth` (`@/lib/data/bills`), `pluggyConfigurada` (`@/lib/pluggy/client`), `buildInstallmentGroups`, `buildCardForecast`, `monthBounds`, `AccountsView`. Confira se `pluggyConfigurada` é síncrona.

- [ ] **Step 7: Apagar o que saiu.** `git rm src/components/finance/card-wallet.tsx src/components/finance/card-art.tsx src/components/finance/cards-card.tsx src/components/finance/accounts-card.tsx src/components/finance/accounts-summary.tsx src/components/finance/card-detail.tsx src/components/finance/card-detail-actions.tsx`. `rg "card-wallet|card-art|cards-card|accounts-card|accounts-summary|card-detail" src` sem resultado (o Dashboard pode importar algum: se importar, troque por algo equivalente no vidro e anote no relatório).

- [ ] **Step 8: Verificar e commitar.** `npm run build`; varredura de travessões.

```bash
git add -A src
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): aba Contas e cartoes com janelas da conta, do cartao e de pagar fatura

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Próximos

**Files:**
- Create: `src/components/finance/upcoming-view.tsx`, `src/components/finance/bill-form-sheet.tsx`, `src/components/finance/pay-bill-sheet.tsx`
- Modify: `src/app/(app)/financas/page.tsx`

**Interfaces:**
- Consumes: `getBillsMonth` e `createBill`/`updateBill`/`deleteBill`/`findBillCandidates`/`payBill`/`unpayBill`/`PayMode` (Task 4); `getRecurringCandidates` (Task 4); `invoiceOccurrence`, `invoiceStatus` (Task 2); `PayInvoiceSheet` (Task 7).
- Produces: `UpcomingView({ occurrences, bills, candidates, balanceToday, categories, banks, cards, year, month })`.

- [ ] **Step 1: `src/components/finance/bill-form-sheet.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, PillTabs, GLASS_FIELD, useConfirm, useSheetClose } from "@/components/immersive";
import { SelectMenu } from "@/components/ui/select-menu";
import { createBill, updateBill, deleteBill } from "@/lib/actions/bills";
import { parseBRL } from "@/lib/money";
import { MoneyInput } from "./money-input";
import { CategorySelect } from "./category-select";
import type { Bill, BillRepeat, BankWithBalance, CardWithInvoice, Category, TxType } from "@/types/finance";

const LABEL = "text-sm font-medium text-white/85";

export type BillDraft = Partial<Omit<Bill, "id">>;

/** Nova conta a pagar ou receber, ou editar uma. `draft` preenche a partir de "Encontrados no histórico". */
export function BillFormSheet({
  bill,
  draft,
  defaultDate,
  categories,
  banks,
  cards,
  onClose,
}: {
  bill?: Bill;
  draft?: BillDraft;
  defaultDate: string;
  categories: Category[];
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  onClose: () => void;
}) {
  return (
    <GlassSheet title={bill ? "Editar conta" : "Nova conta"} onClose={onClose} footer={<Footer bill={bill} />}>
      <Form bill={bill} draft={draft} defaultDate={defaultDate} categories={categories} banks={banks} cards={cards} />
    </GlassSheet>
  );
}

function Footer({ bill }: { bill?: Bill }) {
  const router = useRouter();
  const confirm = useConfirm();
  const close = useSheetClose();
  async function remove() {
    if (!bill) return;
    if (!(await confirm({ title: "Excluir conta", message: `Excluir "${bill.description}"? Os lançamentos já feitos continuam.`, confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      await deleteBill(bill.id);
      toast.success("Conta excluída.");
      router.refresh();
      close();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }
  return (
    <SheetFooter
      danger={bill ? { label: "Excluir", icon: Trash2, onClick: remove } : undefined}
      secondary={{ label: "Cancelar" }}
      primary={{ label: "Salvar", icon: Check, type: "submit", form: "bill-form" }}
    />
  );
}

function Form({ bill, draft, defaultDate, categories, banks, cards }: { bill?: Bill; draft?: BillDraft; defaultDate: string; categories: Category[]; banks: BankWithBalance[]; cards: CardWithInvoice[] }) {
  const router = useRouter();
  const close = useSheetClose();
  const src = bill ?? draft ?? {};
  const [type, setType] = useState<TxType>(src.type ?? "expense");
  const [description, setDescription] = useState(src.description ?? "");
  const [amount, setAmount] = useState(src.amount ? String(src.amount).replace(".", ",") : "");
  const [dueDate, setDueDate] = useState(src.due_date ?? defaultDate);
  const [repeat, setRepeat] = useState<BillRepeat>(src.repeat ?? "monthly");
  const [categoryId, setCategoryId] = useState<number | null>(src.category_id ?? null);
  const [payWith, setPayWith] = useState(src.card_id ? `c${src.card_id}` : src.bank_id ? `b${src.bank_id}` : "");
  const [active, setActive] = useState(src.active ?? true);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = parseBRL(amount);
    if (!description.trim() || !value || value <= 0) return toast.error("Preencha a descrição e um valor válido.");
    setSaving(true);
    try {
      const input = {
        description: description.trim(), amount: value, type, category_id: categoryId,
        bank_id: payWith.startsWith("b") ? Number(payWith.slice(1)) : null,
        card_id: payWith.startsWith("c") ? Number(payWith.slice(1)) : null,
        repeat, due_date: dueDate, active,
      };
      if (bill) await updateBill(bill.id, input);
      else await createBill(input);
      toast.success("Conta salva.");
      router.refresh();
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  const payOptions = [
    { value: "", label: "Não definido" },
    ...banks.map((b) => ({ value: `b${b.id}`, label: b.name, icon: b.icon })),
    ...(type === "expense" ? cards.map((c) => ({ value: `c${c.id}`, label: `Cartão ${c.name}` })) : []),
  ];

  return (
    <form id="bill-form" onSubmit={submit} className="space-y-4" aria-busy={saving}>
      <PillTabs<TxType>
        label="Tipo"
        value={type}
        onChange={(v) => { setType(v); setCategoryId(null); if (v === "income" && payWith.startsWith("c")) setPayWith(""); }}
        items={[{ value: "expense", label: "A pagar" }, { value: "income", label: "A receber" }]}
      />
      <label className="block space-y-1.5"><span className={LABEL}>Descrição</span><input className={GLASS_FIELD} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex.: aluguel" autoFocus /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5"><span className={LABEL}>Valor</span><MoneyInput value={amount} onChange={setAmount} /></label>
        <label className="block space-y-1.5"><span className={LABEL}>{repeat === "once" ? "Vencimento" : "Primeiro vencimento"}</span><input type="date" className={GLASS_FIELD} value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></label>
      </div>
      <div className="space-y-1.5">
        <span className={LABEL}>Repete</span>
        <PillTabs<BillRepeat>
          label="Repetição"
          value={repeat}
          onChange={setRepeat}
          items={[{ value: "once", label: "Uma vez" }, { value: "monthly", label: "Todo mês" }, { value: "yearly", label: "Todo ano" }]}
        />
      </div>
      <div className="space-y-1.5"><span className={LABEL}>Categoria</span><CategorySelect value={categoryId} categories={categories} kind={type} onChange={setCategoryId} /></div>
      <div className="space-y-1.5"><span className={LABEL}>{type === "expense" ? "Paga com" : "Entra em"}</span><SelectMenu value={payWith} options={payOptions} onChange={setPayWith} /></div>
      {bill && repeat !== "once" && (
        <label className="flex items-center gap-2 text-sm text-white/85">
          <input type="checkbox" checked={!active} onChange={(e) => setActive(!e.target.checked)} className="h-4 w-4 accent-white" />
          Pausada (não aparece nos próximos meses)
        </label>
      )}
    </form>
  );
}
```

- [ ] **Step 2: `src/components/finance/pay-bill-sheet.tsx`**

```tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, useSheetClose } from "@/components/immersive";
import { findBillCandidates, payBill, type PayMode } from "@/lib/actions/bills";
import { formatBRL } from "@/lib/money";
import { formatDateBR } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { BillOccurrence, Transaction } from "@/types/finance";

type Choice = { kind: "link"; id: number } | { kind: "create" } | { kind: "none" };

/** "Paguei" / "Recebi": liga a um lançamento, lança agora ou só marca. */
export function PayBillSheet({ occ, onClose }: { occ: BillOccurrence; onClose: () => void }) {
  const verbo = occ.type === "income" ? "Recebi" : "Paguei";
  return (
    <GlassSheet title={`${verbo}: ${occ.description}`} onClose={onClose} footer={<SheetFooter secondary={{ label: "Cancelar" }} primary={{ label: "Confirmar", icon: Check, type: "submit", form: "pay-bill" }} />}>
      <Body occ={occ} />
    </GlassSheet>
  );
}

function Body({ occ }: { occ: BillOccurrence }) {
  const router = useRouter();
  const close = useSheetClose();
  const [cands, setCands] = useState<Transaction[] | null>(null);
  const [choice, setChoice] = useState<Choice>({ kind: "create" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (occ.bill_id === null) return;
    findBillCandidates(occ.bill_id, occ.date)
      .then((list) => {
        setCands(list);
        if (list.length > 0) setChoice({ kind: "link", id: list[0].id });
      })
      .catch(() => setCands([]));
  }, [occ.bill_id, occ.date]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (occ.bill_id === null) return;
    setSaving(true);
    try {
      const mode: PayMode = choice.kind === "link" ? { kind: "link", transactionId: choice.id } : choice;
      await payBill(occ.bill_id, occ.date, mode);
      toast.success(occ.type === "income" ? "Marcado como recebido." : "Marcado como pago.");
      router.refresh();
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  const option = (key: string, selected: boolean, onPick: () => void, title: string, meta: string) => (
    <button key={key} type="button" onClick={onPick} className={cn("flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors", selected ? "bg-white/18 ring-1 ring-white/40" : "hover:bg-white/10")}>
      <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-full border", selected ? "border-white bg-white text-[#0B1220]" : "border-white/40")}>{selected && <Check className="h-3 w-3" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-white">{title}</span>
        <span className="block text-xs text-white/60">{meta}</span>
      </span>
    </button>
  );

  return (
    <form id="pay-bill" onSubmit={submit} className="space-y-3" aria-busy={saving}>
      <p className="text-sm text-white/70">{formatBRL(occ.amount)} · vence {formatDateBR(occ.date)}</p>
      {cands === null ? (
        <p className="flex items-center gap-2 text-sm text-white/60"><Loader2 className="h-4 w-4 animate-spin" /> Procurando o lançamento</p>
      ) : (
        cands.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/55">Lançamentos parecidos</p>
            {cands.map((t) => option(`t${t.id}`, choice.kind === "link" && choice.id === t.id, () => setChoice({ kind: "link", id: t.id }), t.description, `${formatDateBR(t.occurred_on)} · ${formatBRL(Number(t.amount))}`))}
          </div>
        )
      )}
      <div className="space-y-1">
        {option("create", choice.kind === "create", () => setChoice({ kind: "create" }), "Lançar agora", `Cria o lançamento de ${formatBRL(occ.amount)} em ${formatDateBR(occ.date)}`)}
        {option("none", choice.kind === "none", () => setChoice({ kind: "none" }), "Só marcar", "Sem criar lançamento")}
      </div>
    </form>
  );
}
```

- [ ] **Step 3: `src/components/finance/upcoming-view.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, CreditCard, Undo2, Check, Sparkles, ArrowDownLeft, ArrowUpRight, Wallet } from "lucide-react";
import { toast } from "sonner";
import { GlassCard, GlassEmpty, ListRow, DateTile, StatStrip, StatCard, HERO_GLASS, useConfirm } from "@/components/immersive";
import { EntityIcon } from "@/components/ui/entity-icon";
import { unpayBill, createBill } from "@/lib/actions/bills";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";
import { BillFormSheet, type BillDraft } from "./bill-form-sheet";
import { PayBillSheet } from "./pay-bill-sheet";
import { PayInvoiceSheet } from "./pay-invoice-sheet";
import type { Bill, BillOccurrence, BankWithBalance, CardWithInvoice, Category, OccurrenceStatus, RecurringCandidate } from "@/types/finance";

const STATUS: Record<OccurrenceStatus, { label: string; cls: string }> = {
  paid: { label: "Pago", cls: "bg-emerald-400/15 text-emerald-200" },
  late: { label: "Atrasado", cls: "bg-red-400/15 text-red-200" },
  soon: { label: "Vence logo", cls: "bg-amber-400/15 text-amber-200" },
  open: { label: "A vencer", cls: "bg-white/10 text-white/70" },
};
const REPEAT = { once: "Uma vez", monthly: "Mensal", yearly: "Anual", invoice: "Fatura" } as const;

type Open =
  | { kind: "form"; bill?: Bill; draft?: BillDraft }
  | { kind: "pay"; occ: BillOccurrence }
  | { kind: "invoice"; card: CardWithInvoice }
  | null;

/** Aba Próximos: contas a pagar e receber do mês, faturas dos cartões e o que foi achado no histórico. */
export function UpcomingView({
  occurrences,
  bills,
  candidates,
  balanceToday,
  categories,
  banks,
  cards,
  year,
  month,
  defaultDate,
}: {
  occurrences: BillOccurrence[];
  bills: Bill[];
  candidates: RecurringCandidate[];
  balanceToday: number;
  categories: Category[];
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  year: number;
  month: number;
  /** hoje no mês atual; dia 01 nos outros meses (mesma regra do Novo lançamento) */
  defaultDate: string;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [open, setOpen] = useState<Open>(null);
  const mm = String(month).padStart(2, "0");

  const pendentes = occurrences.filter((o) => o.status !== "paid");
  const aPagar = pendentes.filter((o) => o.type === "expense").reduce((s, o) => s + o.amount, 0);
  const aReceber = pendentes.filter((o) => o.type === "income").reduce((s, o) => s + o.amount, 0);
  const previsto = balanceToday + aReceber - aPagar;

  async function undo(o: BillOccurrence) {
    if (o.bill_id === null) return;
    if (!(await confirm({ title: "Desfazer", message: `Voltar "${o.description}" para em aberto? O lançamento ligado continua existindo.`, confirmLabel: "Desfazer" }))) return;
    try {
      await unpayBill(o.bill_id, o.date);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao desfazer");
    }
  }

  async function addCandidate(c: RecurringCandidate) {
    const last = new Date(year, month, 0).getDate();
    try {
      await createBill({
        description: c.name, amount: c.amount, type: "expense", category_id: c.category_id,
        bank_id: c.card_id ? null : c.bank_id, card_id: c.card_id, repeat: "monthly",
        due_date: `${year}-${mm}-${String(Math.min(c.billing_day, last)).padStart(2, "0")}`, active: true,
      });
      toast.success(`"${c.name}" virou conta mensal.`);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao adicionar");
    }
  }

  function originOf(o: BillOccurrence): string {
    if (o.card_id) return `Cartão ${cards.find((c) => c.id === o.card_id)?.name ?? ""}`;
    return banks.find((b) => b.id === o.bank_id)?.name ?? "";
  }

  return (
    <div className="space-y-4">
      <StatStrip cols={3}>
        <StatCard icon={ArrowUpRight} label="A pagar" value={aPagar} currency />
        <StatCard icon={ArrowDownLeft} label="A receber" value={aReceber} currency />
        <StatCard icon={Wallet} label="Saldo previsto" value={previsto} currency hint="Saldo de hoje + a receber - a pagar" tone={previsto < 0 ? "text-red-300" : undefined} />
      </StatStrip>

      <GlassCard
        title="Contas do mês"
        headerRight={<button type="button" onClick={() => setOpen({ kind: "form" })} className={HERO_GLASS}><Plus className="h-4 w-4" /> Nova conta</button>}
        body="list"
      >
        {occurrences.length === 0 ? (
          <GlassEmpty lottie="/lottie/empty-finance.lottie" text="Nada para pagar ou receber neste mês." />
        ) : (
          occurrences.map((o) => {
            const cat = categories.find((c) => c.id === o.category_id);
            const paid = o.status === "paid";
            const card = o.kind === "invoice" ? cards.find((c) => c.id === o.card_id) : undefined;
            return (
              <ListRow
                key={o.key}
                onClick={() => {
                  if (o.kind === "invoice") router.push("/financas?aba=contas");
                  else setOpen({ kind: "form", bill: bills.find((b) => b.id === o.bill_id) });
                }}
                leading={
                  <div className="flex items-center gap-2">
                    <DateTile date={o.date} />
                    <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white sm:grid">
                      {o.kind === "invoice" ? <CreditCard className="h-4 w-4" /> : <EntityIcon value={cat?.icon ?? "tag"} size={16} />}
                    </span>
                  </div>
                }
                title={o.description}
                meta={
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS[o.status].cls)}>
                      {paid && o.type === "income" ? "Recebido" : STATUS[o.status].label}
                      {paid && o.payment?.auto ? " (sozinho)" : ""}
                    </span>
                    <span>{REPEAT[o.repeat]}{originOf(o) ? ` · ${originOf(o)}` : ""}</span>
                  </span>
                }
                trailingInteractive
                trailing={
                  <div className="flex items-center gap-2">
                    {paid ? (
                      o.kind === "bill" && (
                        <button type="button" aria-label="Desfazer" onClick={(e) => { e.stopPropagation(); undo(o); }} className="grid h-8 w-8 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white">
                          <Undo2 className="h-4 w-4" />
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (card) setOpen({ kind: "invoice", card });
                          else setOpen({ kind: "pay", occ: o });
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/25"
                      >
                        <Check className="h-3.5 w-3.5" /> {o.type === "income" ? "Recebi" : "Paguei"}
                      </button>
                    )}
                    <span className={cn("text-sm font-semibold tabular-nums", o.type === "income" ? "text-emerald-300" : "text-white", paid && "opacity-60")}>
                      {formatBRL(o.amount)}
                    </span>
                  </div>
                }
              />
            );
          })
        )}
      </GlassCard>

      {candidates.length > 0 && (
        <GlassCard title={<span className="flex items-center gap-2"><Sparkles className="h-4 w-4" /> Encontrados no histórico</span>} body="list">
          {candidates.map((c) => (
            <ListRow
              key={c.key}
              title={c.name}
              meta={`Apareceu em ${c.months} meses · dia ${c.billing_day}`}
              trailingInteractive
              trailing={
                <div className="flex items-center gap-2">
                  <span className="text-sm tabular-nums text-white/80">{formatBRL(c.amount)}</span>
                  <button type="button" onClick={() => addCandidate(c)} className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/25">
                    <Plus className="h-3.5 w-3.5" /> Adicionar
                  </button>
                </div>
              }
            />
          ))}
        </GlassCard>
      )}

      {open?.kind === "form" && (
        <BillFormSheet bill={open.bill} draft={open.draft} defaultDate={defaultDate} categories={categories} banks={banks} cards={cards} onClose={() => setOpen(null)} />
      )}
      {open?.kind === "pay" && <PayBillSheet occ={open.occ} onClose={() => setOpen(null)} />}
      {open?.kind === "invoice" && <PayInvoiceSheet card={open.card} banks={banks} defaultAmount={open.card.fatura_mes} onClose={() => setOpen(null)} />}
    </div>
  );
}
```
  `StatCard.tone` é uma classe de texto (padrão `text-white`), por isso `"text-red-300"`.

- [ ] **Step 4: Página.** No ramo `aba === "proximos"` de `page.tsx`:
  ```tsx
  const [billsMonth, cardPayments] = await Promise.all([
    getBillsMonth(year, month, today),
    getCardPayments(year, month).catch(() => []),
  ]);
  const candidates = await getRecurringCandidates(year, month, billsMonth.bills.map((b) => b.description));
  const invoices = data.cards
    .map((c) =>
      invoiceOccurrence(c, invoiceStatus(c, cardPayments.filter((t) => t.card_id === c.id), today).estado === "paga", today)
    )
    .filter((o): o is NonNullable<typeof o> => o !== null);
  const occurrences = [...billsMonth.occurrences, ...invoices].sort(
    (a, b) => a.date.localeCompare(b.date) || a.description.localeCompare(b.description)
  );
  body = (
    <UpcomingView
      occurrences={occurrences}
      bills={billsMonth.bills}
      candidates={candidates}
      balanceToday={now.banks.reduce((s, b) => s + b.balance, 0)}
      categories={data.categories}
      banks={data.banks}
      cards={data.cards}
      year={year}
      month={month}
      defaultDate={defaultDate}
    />
  );
  ```
  `defaultDate` é a mesma variável que a Task 6 criou para o `FinanceHeader` (`offset === 0 ? today : dia 01 do mês visto`). Imports: `getRecurringCandidates`, `invoiceOccurrence`, `UpcomingView`. Com isso, o ramo "Em construção" some.

- [ ] **Step 5: Verificar e commitar.** `npm run build`; varredura de travessões.

```bash
git add -A src
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): aba Proximos com contas a pagar e receber, faturas e pago automatico

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Categorias e regras, importar no vidro e limpeza

**Files:**
- Create: `src/components/finance/categories-rules-sheet.tsx`
- Modify: `src/components/finance/finance-header.tsx`, `src/components/finance/import-modal.tsx`, `src/components/finance/category-select.tsx` (se abrir o gerenciador antigo), `package.json`
- Delete: `category-manager.tsx`, `category-manager-button.tsx`, `category-donut.tsx`, `category-donut-chart.tsx`, `category-legend.tsx`, `import-button.tsx`, `src/lib/finance/category-chart.ts`, `src/components/ui/modal.tsx` (se sem uso), `src/components/ui/panel-header.tsx` e `src/components/ui/segmented.tsx` (se sem uso)

**Interfaces:**
- Consumes: `createCategory`, `updateCategory`, `deleteCategory` (`@/lib/actions/finance`); `deleteCategoryRule` (Task 3); `CategoryRule`.
- Produces: `CategoriesRulesSheet({ categories, rules, onClose })`.

- [ ] **Step 1: `src/components/finance/categories-rules-sheet.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, Check, X } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, PillTabs, ListRow, GLASS_FIELD, GlassEmpty, useConfirm } from "@/components/immersive";
import { IconPicker } from "@/components/ui/icon-picker";
import { EntityIcon } from "@/components/ui/entity-icon";
import { createCategory, updateCategory, deleteCategory } from "@/lib/actions/finance";
import { deleteCategoryRule } from "@/lib/actions/review";
import type { Category, CategoryRule, TxType } from "@/types/finance";

type Tab = TxType | "rules";
type Editing = { id: number | null; name: string; icon: string } | null;

/** Categorias (despesa e receita) e regras de categoria, numa janela só. */
export function CategoriesRulesSheet({ categories, rules, onClose }: { categories: Category[]; rules: CategoryRule[]; onClose: () => void }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>("expense");
  const [editing, setEditing] = useState<Editing>(null);
  const [saving, setSaving] = useState(false);
  const catById = new Map(categories.map((c) => [c.id, c]));
  const list = tab === "rules" ? [] : categories.filter((c) => c.kind === tab).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

  async function save() {
    if (!editing || tab === "rules") return;
    if (!editing.name.trim()) return toast.error("Dê um nome à categoria.");
    setSaving(true);
    try {
      const input = { name: editing.name.trim(), icon: editing.icon || "tag", kind: tab };
      if (editing.id) await updateCategory(editing.id, input);
      else await createCategory(input);
      setEditing(null);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  }

  async function removeCategory(c: Category) {
    if (!(await confirm({ title: "Excluir categoria", message: `Excluir "${c.name}"? Os lançamentos dela ficam sem categoria e as regras dela somem.`, confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      await deleteCategory(c.id);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }

  async function removeRule(r: CategoryRule) {
    if (!(await confirm({ title: "Excluir regra", message: `Excluir a regra "${r.pattern}"? Os lançamentos já categorizados não mudam.`, confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      await deleteCategoryRule(r.id);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }

  const editor = editing && (
    <div className="space-y-3 rounded-2xl bg-white/8 p-3">
      <input className={GLASS_FIELD} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Nome da categoria" autoFocus />
      <IconPicker value={editing.icon} onChange={(icon) => setEditing({ ...editing, icon })} fallback="tag" />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setEditing(null)} className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-white/75 hover:bg-white/10"><X className="h-3.5 w-3.5" /> Cancelar</button>
        <button type="button" onClick={save} disabled={saving} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1220] disabled:opacity-50"><Check className="h-3.5 w-3.5" /> Salvar</button>
      </div>
    </div>
  );

  return (
    <GlassSheet title="Categorias e regras" size="lg" onClose={onClose}>
      <div className="space-y-4">
        <PillTabs<Tab>
          label="Seção"
          value={tab}
          onChange={(v) => { setTab(v); setEditing(null); }}
          items={[
            { value: "expense", label: "Despesas" },
            { value: "income", label: "Receitas" },
            { value: "rules", label: "Regras", count: rules.length },
          ]}
        />

        {tab === "rules" ? (
          rules.length === 0 ? (
            <GlassEmpty lottie="/lottie/empty-finance.lottie" text="Nenhuma regra ainda. Ao revisar um lançamento, marque &quot;Sempre usar esta categoria&quot;." />
          ) : (
            <div>
              {rules.map((r) => {
                const c = catById.get(r.category_id);
                return (
                  <ListRow
                    key={r.id}
                    leading={<span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white"><EntityIcon value={c?.icon ?? "tag"} size={16} /></span>}
                    title={`Descrição com "${r.pattern}"`}
                    meta={`vira ${c?.name ?? "categoria apagada"}`}
                    trailingInteractive
                    trailing={<button type="button" aria-label="Excluir regra" onClick={() => removeRule(r)} className="grid h-8 w-8 place-items-center rounded-full text-white/60 hover:bg-red-500/15 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>}
                  />
                );
              })}
            </div>
          )
        ) : (
          <>
            {editing?.id === null && editor}
            <div>
              {list.map((c) =>
                editing?.id === c.id ? (
                  <div key={c.id} className="py-1">{editor}</div>
                ) : (
                  <ListRow
                    key={c.id}
                    leading={<span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white"><EntityIcon value={c.icon} size={16} /></span>}
                    title={c.name}
                    trailingInteractive
                    trailing={
                      <div className="flex gap-1">
                        <button type="button" aria-label="Editar" onClick={() => setEditing({ id: c.id, name: c.name, icon: c.icon })} className="grid h-8 w-8 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"><Pencil className="h-4 w-4" /></button>
                        <button type="button" aria-label="Excluir" onClick={() => removeCategory(c)} className="grid h-8 w-8 place-items-center rounded-full text-white/60 hover:bg-red-500/15 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    }
                  />
                )
              )}
            </div>
            {!editing && (
              <button type="button" onClick={() => setEditing({ id: null, name: "", icon: "" })} className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/20">
                <Plus className="h-4 w-4" /> Nova categoria
              </button>
            )}
          </>
        )}
      </div>
    </GlassSheet>
  );
}
```
  Confira os campos de `categoryInput` depois da Task 2 (`name`, `icon`, `kind`); se exigir outro, ajuste. O texto do `GlassEmpty` usa aspas retas escapadas para JSX: prefira `{'Nenhuma regra ainda. Ao revisar um lançamento, marque "Sempre usar esta categoria".'}`.

- [ ] **Step 2: Ligar no topo.** Em `finance-header.tsx`, renderize `{catsOpen && <CategoriesRulesSheet categories={categories} rules={rules} onClose={() => setCatsOpen(false)} />}` e volte o botão para `setCatsOpen(true)` (tire o `toast.info` e o `_` de `rules`, se usados).

- [ ] **Step 3: `import-modal.tsx` no vidro.** Leia o arquivo. Troque o contêiner (`Modal` ou o que houver) por `GlassSheet` com `size="lg"`, título "Importar extrato" e rodapé por `SheetFooter` (voltar/cancelar como `secondary`, importar como `primary`); área de soltar arquivo com `border-2 border-dashed border-white/25 bg-white/5`, arrastando `border-white/60 bg-white/10`; tabela de prévia com linhas `border-white/10`, texto `text-white`/`text-white/60`; selects e campos já no vidro (`SelectMenu`, `GLASS_FIELD`). A lógica (parse OFX, `bulkCreateTransactions`) não muda. O `CategorySelect` de cada linha continua opcional (linha sem categoria chega "para revisar", ver Task 3).

- [ ] **Step 4: `category-select.tsx`.** Se ele abre o `CategoryManager` antigo (rodapé "Gerenciar categorias" ou edição de opção), troque por um formulário inline de nova categoria no próprio menu ou remova o atalho de gerenciar (o lugar de gerenciar passa a ser Categorias e regras). Criar categoria pelo menu continua funcionando.

- [ ] **Step 5: Apagar o que ficou sem uso.**
  ```bash
  git rm src/components/finance/category-manager.tsx src/components/finance/category-manager-button.tsx src/components/finance/category-donut.tsx src/components/finance/category-donut-chart.tsx src/components/finance/category-legend.tsx src/components/finance/import-button.tsx src/lib/finance/category-chart.ts
  ```
  Antes de cada um, `rg "<nome-do-arquivo-sem-extensão>" src` precisa mostrar só ele mesmo. Depois:
  - `rg "components/ui/modal" src`: sem resultado, então `git rm src/components/ui/modal.tsx`;
  - `rg "ui/panel-header|ui/segmented" src`: sem resultado, então `git rm src/components/ui/panel-header.tsx src/components/ui/segmented.tsx`;
  - `rg "recharts" src`: sem resultado, então `npm uninstall recharts` (atualiza `package.json` e `package-lock.json`).
  - `rg "monthly_limit" src` só pode aparecer em `src/types/finance.ts` (coluna continua no banco).

- [ ] **Step 6: Varredura de tema claro em Finanças.** `rg "bg-card|bg-popover|bg-muted|bg-accent|bg-primary|border-border|text-muted-foreground|text-primary" src/components/finance src/app/(app)/financas` sem resultado. Corrija o que sobrar com as trocas do Step 2 da Task 5.

- [ ] **Step 7: Verificar e commitar.** `npm run build`; varredura de travessões.

```bash
git add -A
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): categorias e regras, importar no vidro e limpeza do que saiu

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Documentação e conferência final (controlador)

**Files:**
- Modify: `HANDOFF.md`, `D:\SegundoCerebro\Projetos\Zênite.md`

- [ ] **Step 1: Migrações.** Confirme com o dono que as três migrações da Task 1 foram rodadas (ou rode com o OK explícito dele) e confira pelo MCP do Supabase, só leitura: `select count(*) from categories group by user_id, kind, name_key having count(*) > 1` vazio; `bills` com as 4 assinaturas e os 7 agendados copiados; `category_rules` existe.

- [ ] **Step 2: Conferência no navegador (PC e 375px)**, com dados reais:
  - Resumo: Sobra, Tenho, Devo e fatura atual batem com Contas e cartões; Saiu não muda depois de pagar uma fatura.
  - Lançamentos: filtro de conta mostra o saldo do fim do dia; transferência aparece uma vez; revisar um pendente com regra categoriza os outros que batem; "Marcar tudo como revisado".
  - Novo lançamento nos quatro tipos; compra parcelada mostra a fatura em que cai.
  - Contas e cartões: janelas da conta e do cartão, pagar fatura, editar cartão, nova conta, Conectar banco.
  - Próximos: lista com as contas copiadas e as faturas; nova conta mensal; lançamento manual com mesma palavra e valor parecido liga sozinho ("Pago (sozinho)"); "Paguei" com candidatos, lançar agora e só marcar; desfazer.
  - Categorias e regras: sem repetição, criar, editar, excluir; regra aparece e é excluída.
  - `/financas?aba=visao` e `?aba=recorrentes` redirecionam; `/financas?new=1` abre o Novo lançamento; Dashboard sem erro.
  - Console sem erro.

- [ ] **Step 3: HANDOFF.** Data do topo, "Estado atual" e a seção da Onda 25: o que mudou e por quê (decisões do spec), a regra da Onda 20 desfeita por decisão do dono, as três migrações (e se foram rodadas), tabelas `subscriptions`/`planned_items` e coluna `monthly_limit` sem uso, arquivos que saíram, branch e commits.

- [ ] **Step 4: Obsidian.** Em `D:\SegundoCerebro\Projetos\Zênite.md`, histórico com a data (dd/mm/aaaa) e um resumo da Onda 25 em 3 a 5 linhas, sem travessão.

- [ ] **Step 5: Commit.**

```bash
git add HANDOFF.md
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "docs: Onda 25 (Financas repensada) no HANDOFF

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
  Merge na `main` e push só com o OK explícito do dono, e só depois das três migrações rodadas.
