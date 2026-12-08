# Zerar Finanças (Onda 26): design

Data: 08/12/2026. Pedido do dono: "uma opção de limpar todos os lançamentos e próximos, cartões, para zerar tudo".

## 1. Decisões (com o porquê)

1. **O que some: tudo que é dinheiro.**
   - Some: lançamentos, contas de Próximos (`bills` e `bill_payments`), cartões, contas bancárias, conexões Pluggy (`pluggy_items`) e as tabelas antigas sem uso (`subscriptions`, `planned_items`).
   - **Ficam categorias e regras de categoria:** são só organização e dão trabalho para refazer.
   - Descartado "só lançamentos, Próximos e cartões": a conta bancária ficaria com o saldo inicial antigo, e a conexão Pluggy traria os lançamentos de volta na próxima sincronização.
   - Descartado "tudo mesmo": apagaria também categorias e regras, sem ganho.
   - As tabelas antigas também são apagadas para nada voltar se a 0025 for rodada de novo (a cópia dela é idempotente, mas recria o que estiver nas tabelas antigas).
2. **Confirmação: digitar ZERAR.**
   - O botão final só libera com a palavra digitada (maiúsculas ou minúsculas, sem espaços nas pontas). O servidor confere de novo.
   - Descartado "confirmação simples": um toque sem querer no celular apagaria tudo sem volta.
3. **Lugar: fim do menu "Mais ações" de Finanças**, em vermelho e separado das outras opções.
   - O botão "Mais ações" passa a aparecer também no computador (hoje é `md:hidden`).
   - Descartado "Perfil, zona de perigo": fica longe de onde a pessoa pensa em Finanças.
4. **Apagar numa transação só, por função no banco (migração 0026).** Se qualquer parte falhar, nada é apagado.
   - Descartado: vários `delete` seguidos pelo app, que podiam deixar Finanças pela metade.

## 2. Banco: migração `20260701000026_reset_finance.sql`

```sql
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
```

- **`security invoker`:** a função roda com o RLS de quem chama (`own_rows`) e o `where user_id = uid` repete a trava. Ninguém alcança dado de outro usuário.
- Uma chamada RPC roda numa transação só: se um `delete` falha, nada é apagado.

## 3. Servidor (`src/lib/actions/finance-reset.ts`)

- **`getFinanceResetCounts()`:**
  - `requireUser`.
  - Conta, com `count: "exact", head: true`, as linhas do usuário em `transactions`, `bills`, `credit_cards`, `banks` e `pluggy_items`.
  - Devolve `{ transactions, bills, cards, banks, connections }`.
- **`resetFinance(confirmText: string)`:**
  1. `requireUser`, depois `enforceRate("financeWrite", userId, ...)`.
  2. Se `confirmText.trim().toUpperCase() !== "ZERAR"`, lança `"Digite ZERAR para confirmar."`.
  3. Lê os `item_id` de `pluggy_items` do usuário.
  4. Chama `supabase.rpc("reset_finance")`. Se der erro, lança `"Não foi possível zerar Finanças: <mensagem>"` e para aqui.
  5. Para cada `item_id`, chama `pluggy().deleteItem(itemId)` dentro de `try/catch`. Um erro só vai para o `console.error` e não desfaz o que foi zerado. Mesmo motivo do "Desconectar": parar a coleta e a cobrança.
  6. `revalidatePath("/financas")` e `revalidatePath("/")` (o Dashboard mostra saldo e gastos).

## 4. Tela

**`FinanceHeader`:**
- O botão "Mais ações" aparece em todas as larguras.
- O menu ganha, depois de um divisor, o item "Zerar Finanças": ícone `Trash2`, texto e ícone em vermelho (`text-red-300`), fundo do ícone `bg-red-500/15`.
- O item fecha o menu e abre `ResetFinanceSheet`.

**`src/components/finance/reset-finance-sheet.tsx` (novo, `GlassSheet` título "Zerar Finanças"):**
- Ao abrir, chama `getFinanceResetCounts()`. Enquanto carrega, mostra "Contando...".
- **Texto:** "Isto apaga de vez:", seguido da lista com as contagens:
  - "N lançamentos";
  - "N contas de Próximos";
  - "N cartões";
  - "N contas bancárias";
  - "N conexões com banco".
  Cada linha usa singular ou plural conforme N.
- **Aviso:** "Categorias e regras continuam. Não tem como desfazer."
- **Campo:** "Digite ZERAR para confirmar", com `autoComplete="off"` e `autoCapitalize="characters"`.
- **`SheetFooter`:**
  - "Cancelar";
  - "Zerar tudo", vermelho e desabilitado até o texto bater e as contagens chegarem.
- **Enquanto grava:** trava por `useRef` contra duplo clique, e o botão mostra "Zerando...".
- **Sucesso:** toast "Finanças zerada", fecha a janela e chama `router.refresh()`.
- **Erro:** toast com a mensagem; a janela continua aberta.

Depois de zerado, as categorias continuam, então o "primeiro acesso" não semeia nada de novo.

## 5. Fora do escopo

- Lixeira ou desfazer.
- Exportar backup antes de zerar.
- Zerar só um período.

## 6. Validação

- `npm run build` e a varredura `rg "—|–" src`.
- No navegador, sem zerar os dados reais:
  - o menu aparece no PC e no celular (375px);
  - a janela mostra as contagens reais;
  - o botão só libera com ZERAR.
- **Zerar de verdade só com o OK do dono.** Os dados dele são reais, então o teste da função em si é feito numa transação com `rollback` no banco.
