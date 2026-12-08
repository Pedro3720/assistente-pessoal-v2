# Zerar Finanças (Onda 26) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar em Finanças a opção "Zerar Finanças", que apaga de uma vez lançamentos, Próximos, cartões, contas bancárias e conexões Pluggy, mantendo categorias e regras.

**Architecture:**
- Uma função `reset_finance()` no Postgres (`security invoker`, RLS de quem chama) apaga tudo numa transação só.
- Uma Server Action confere a palavra ZERAR, chama a função e depois desliga as conexões no Pluggy, em modo melhor esforço.
- Uma janela de vidro (`GlassSheet`) mostra as contagens e pede ZERAR. Ela é aberta pelo menu "Mais ações" do topo de Finanças.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, Supabase (RLS `own_rows`), `sonner`, `lucide-react`.

## Global Constraints

- **Texto visível:** nunca use travessão `—` nem `–`. Valide com `rg "—|–" src`.
- **Validação:** `npm run build`, que tem de passar. Não há framework de testes.
- **Dados reais:**
  - não zerar os dados do dono no navegador;
  - o teste da função no banco é feito com `begin; ... rollback;`.
- **Contagens:** usar singular ou plural conforme N ("1 lançamento", "2 lançamentos").
- **Palavra de confirmação:** `ZERAR`. Comparar com `trim().toUpperCase()`, no cliente e no servidor.
- **Rate limit:** `enforceRate("financeWrite", userId, ...)` em `resetFinance`.
- **Commits:** `git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit`, com a mensagem terminando em `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 1: Função no banco e Server Actions

**Files:**
- Create: `supabase/migrations/20260701000026_reset_finance.sql`
- Create: `src/lib/actions/finance-reset.ts`

**Interfaces:**
- **Produces:**
  - `getFinanceResetCounts(): Promise<FinanceResetCounts>`
  - `resetFinance(confirmText: string): Promise<void>`
  - `type FinanceResetCounts = { transactions: number; bills: number; cards: number; banks: number; connections: number }`

- [ ] **Step 1: Migração**

```sql
-- Onda 26: "Zerar Finanças". Apaga numa transação só tudo que é dinheiro do usuário logado.
-- Categorias e regras de categoria ficam. security invoker: roda com o RLS de quem chama.
create or replace function public.reset_finance()
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  delete from public.bill_payments where user_id = uid;
  delete from public.bills         where user_id = uid;
  delete from public.planned_items where user_id = uid;
  delete from public.subscriptions where user_id = uid;
  delete from public.transactions  where user_id = uid;
  delete from public.credit_cards  where user_id = uid;
  delete from public.banks         where user_id = uid;
  delete from public.pluggy_items  where user_id = uid;
end
$$;

revoke all on function public.reset_finance() from public, anon;
grant execute on function public.reset_finance() to authenticated;

notify pgrst, 'reload schema';
```

- [ ] **Step 2: Server Actions**

```ts
"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { enforceRate } from "@/lib/ratelimit";
import { pluggy } from "@/lib/pluggy/client";

export type FinanceResetCounts = {
  transactions: number;
  bills: number;
  cards: number;
  banks: number;
  connections: number;
};

/** Quantas linhas de cada tipo o "Zerar Finanças" vai apagar (para mostrar antes de confirmar). */
export async function getFinanceResetCounts(): Promise<FinanceResetCounts> {
  const { supabase, userId } = await requireUser();
  const count = async (table: string) => {
    const { count: n, error } = await supabase
      .from(table)
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return n ?? 0;
  };
  const [transactions, bills, cards, banks, connections] = await Promise.all([
    count("transactions"),
    count("bills"),
    count("credit_cards"),
    count("banks"),
    count("pluggy_items"),
  ]);
  return { transactions, bills, cards, banks, connections };
}

/**
 * Zera Finanças: apaga numa transação só (função reset_finance no banco) lançamentos, Próximos,
 * cartões, contas bancárias e conexões. Categorias e regras ficam. Depois desliga as conexões
 * no Pluggy (melhor esforço: um erro lá não desfaz o que foi zerado).
 */
export async function resetFinance(confirmText: string): Promise<void> {
  const { supabase, userId } = await requireUser();
  await enforceRate("financeWrite", userId, "Muitas ações em pouco tempo. Aguarde um instante.");
  if (confirmText.trim().toUpperCase() !== "ZERAR") throw new Error("Digite ZERAR para confirmar.");

  const { data: items, error: itemsErr } = await supabase
    .from("pluggy_items")
    .select("item_id")
    .eq("user_id", userId);
  if (itemsErr) throw new Error(itemsErr.message);

  const { error } = await supabase.rpc("reset_finance");
  if (error) throw new Error(`Não foi possível zerar Finanças: ${error.message}`);

  for (const it of items ?? []) {
    try {
      await pluggy().deleteItem(it.item_id as string);
    } catch (e) {
      console.error("[pluggy] deleteItem (zerar):", e instanceof Error ? e.message : e);
    }
  }

  revalidatePath("/financas");
  revalidatePath("/");
}
```

- [ ] **Step 3: Rodar a migração** (com o OK do dono, pelo MCP do Supabase, `apply_migration` com o nome `reset_finance`).

- [ ] **Step 4: Testar a função sem perder dados**
  - Rodar no banco:
    ```sql
    begin;
    select set_config('request.jwt.claims', json_build_object('sub', '<uid do dono>', 'role', 'authenticated')::text, true);
    set local role authenticated;
    select public.reset_finance();
    select (select count(*) from transactions) t, (select count(*) from bills) b, (select count(*) from banks) k, (select count(*) from categories) c;
    rollback;
    ```
  - Esperado:
    - `t`, `b` e `k` iguais a 0;
    - `c` igual ao total de antes;
    - depois do `rollback`, os dados continuam lá.

- [ ] **Step 5: Build**
  - Rodar `npm run build`. Esperado: passa.

- [ ] **Step 6: Commit**
  - Arquivos: `supabase/migrations/20260701000026_reset_finance.sql` e `src/lib/actions/finance-reset.ts`.
  - Mensagem: `feat(financas): funcao reset_finance e acoes de zerar`.

### Task 2: Janela "Zerar Finanças" e item no menu

**Files:**
- Create: `src/components/finance/reset-finance-sheet.tsx`
- Modify: `src/components/finance/finance-header.tsx`

**Interfaces:**
- **Consumes:** `getFinanceResetCounts`, `resetFinance` e `FinanceResetCounts` da Task 1.
- **Produces:** `ResetFinanceSheet({ onClose }: { onClose: () => void })`.

- [ ] **Step 1: Janela**
  - O rodapé é próprio, porque o primário do `SheetFooter` é branco e aqui o botão final é vermelho.

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, GLASS_FIELD, HERO_GLASS, useSheetClose } from "@/components/immersive";
import { getFinanceResetCounts, resetFinance, type FinanceResetCounts } from "@/lib/actions/finance-reset";
import { cn } from "@/lib/utils";

const WORD = "ZERAR";

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Zerar Finanças: mostra o que vai sumir e só apaga depois de digitar ZERAR. */
export function ResetFinanceSheet({ onClose }: { onClose: () => void }) {
  const [counts, setCounts] = useState<FinanceResetCounts | null>(null);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const ready = counts !== null && text.trim().toUpperCase() === WORD && !saving;
  return (
    <GlassSheet
      title="Zerar Finanças"
      onClose={onClose}
      footer={<Footer ready={ready} saving={saving} />}
    >
      <Body counts={counts} setCounts={setCounts} text={text} setText={setText} setSaving={setSaving} />
    </GlassSheet>
  );
}

function Footer({ ready, saving }: { ready: boolean; saving: boolean }) {
  const close = useSheetClose();
  return (
    <div className="flex items-center justify-end gap-2">
      <button type="button" onClick={close} className={cn(HERO_GLASS, "flex-1 justify-center md:flex-none")}>
        Cancelar
      </button>
      <button
        type="submit"
        form="reset-finance"
        disabled={!ready}
        className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-red-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-400 disabled:cursor-not-allowed disabled:opacity-40 md:flex-none"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
        {saving ? "Zerando..." : "Zerar tudo"}
      </button>
    </div>
  );
}

function Body({
  counts,
  setCounts,
  text,
  setText,
  setSaving,
}: {
  counts: FinanceResetCounts | null;
  setCounts: (c: FinanceResetCounts) => void;
  text: string;
  setText: (t: string) => void;
  setSaving: (s: boolean) => void;
}) {
  const router = useRouter();
  const close = useSheetClose();
  const busy = useRef(false);

  useEffect(() => {
    getFinanceResetCounts()
      .then(setCounts)
      .catch((err) => toast.error(err instanceof Error ? err.message : "Erro ao contar"));
  }, [setCounts]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (counts === null || text.trim().toUpperCase() !== WORD) return;
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await resetFinance(text);
      toast.success("Finanças zerada");
      router.refresh();
      close();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao zerar");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <form id="reset-finance" onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-medium text-white">Isto apaga de vez:</p>
        {counts === null ? (
          <p className="flex items-center gap-2 text-sm text-white/60"><Loader2 className="h-4 w-4 animate-spin" /> Contando...</p>
        ) : (
          <ul className="space-y-1 rounded-2xl bg-white/8 px-4 py-3 text-sm text-white/85">
            <li>{plural(counts.transactions, "lançamento", "lançamentos")}</li>
            <li>{plural(counts.bills, "conta de Próximos", "contas de Próximos")}</li>
            <li>{plural(counts.cards, "cartão", "cartões")}</li>
            <li>{plural(counts.banks, "conta bancária", "contas bancárias")}</li>
            <li>{plural(counts.connections, "conexão com banco", "conexões com banco")}</li>
          </ul>
        )}
        <p className="text-sm text-red-200/90">Categorias e regras continuam. Não tem como desfazer.</p>
      </div>
      <label className="block space-y-1.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-white/55">Digite ZERAR para confirmar</span>
        <input
          className={GLASS_FIELD}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ZERAR"
        />
      </label>
    </form>
  );
}
```

- [ ] **Step 2: Conferir os exports**
  - `@/components/immersive` precisa exportar `GLASS_FIELD`, `HERO_GLASS` e `useSheetClose`. `GLASS_FIELD` e `useSheetClose` já são exportados.
  - Se `HERO_GLASS` não estiver no `index.ts`, ele vem de `./hero-action` e o `FinanceHeader` já o importa de `@/components/immersive`. Confira com `grep`.

- [ ] **Step 3: Menu no `FinanceHeader`**
  - **Imports:** acrescentar `Trash2` ao import do `lucide-react` e importar `{ ResetFinanceSheet } from "./reset-finance-sheet"`.
  - **Estado:** `const [resetOpen, setResetOpen] = useState(false);`.
  - **Botão "Mais ações":** trocar a classe `` `${HERO_GLASS} md:hidden` `` por `HERO_GLASS`.
  - **Menu:** depois do `.map(...)` do menu, ainda dentro do `<div className="space-y-1">`, acrescentar:

```tsx
            <div className="my-2 h-px bg-white/10" />
            <button
              type="button"
              onClick={() => { setMoreOpen(false); setResetOpen(true); }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium text-red-300 hover:bg-red-500/10"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-red-500/15"><Trash2 className="h-4 w-4" /></span>
              Zerar Finanças
            </button>
```

  - **Janela:** junto das outras janelas, no fim do JSX: `{resetOpen && <ResetFinanceSheet onClose={() => setResetOpen(false)} />}`.

- [ ] **Step 4: Build e varredura**
  - `npm run build`: deve passar.
  - `rg "—|–" src/components/finance/reset-finance-sheet.tsx src/lib/actions/finance-reset.ts`: não deve achar nada.

- [ ] **Step 5: Conferir no navegador sem zerar**
  - Em `/financas`, no PC e a 375px:
    - o menu "Mais ações" aparece;
    - "Zerar Finanças" fica em vermelho;
    - a janela mostra as contagens reais;
    - "Zerar tudo" fica desabilitado até digitar ZERAR.
  - Fechar com Cancelar.

- [ ] **Step 6: Commit**
  - Arquivos: `src/components/finance/reset-finance-sheet.tsx` e `src/components/finance/finance-header.tsx`.
  - Mensagem: `feat(financas): janela Zerar Financas no menu`.
