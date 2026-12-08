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
