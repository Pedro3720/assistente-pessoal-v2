-- Onda 26: "Zerar Finanças". Apaga numa transação só tudo que é dinheiro do usuário logado.
-- Categorias e regras de categoria ficam. security invoker: roda com o RLS de quem chama.
-- Devolve os item_id das conexões Pluggy apagadas, para o app desligá-las também no Pluggy
-- (lidos no mesmo comando que apaga, então nenhuma conexão escapa entre a leitura e o delete).
drop function if exists public.reset_finance();
create function public.reset_finance()
returns setof text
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
  return query
    with gone as (delete from public.pluggy_items where user_id = uid returning item_id)
    select gone.item_id from gone;
end
$$;

revoke all on function public.reset_finance() from public, anon;
grant execute on function public.reset_finance() to authenticated;

notify pgrst, 'reload schema';
