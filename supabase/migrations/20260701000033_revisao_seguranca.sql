-- ============================================================
-- Migração 33: revisão de segurança e desempenho (checklist de 27/12/2026)
-- ============================================================

-- ---------- Limite de tentativas ----------
-- O Upstash saiu em 15/12/2026 e o limite ficou desligado. O contador passa a morar aqui.
-- `key` é um HMAC feito no servidor: a tabela não guarda e-mail nem IP. Só a chave secreta alcança.
create table public.rate_limits (
  key      text primary key check (char_length(key) between 10 and 120),
  resets   timestamptz not null,
  hits     integer not null default 1
);
create index rate_limits_resets_idx on public.rate_limits (resets);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from public, anon, authenticated;
grant all on public.rate_limits to service_role;

-- Conta a tentativa ANTES do que ela protege. Um comando só: pedidos ao mesmo tempo não passam do teto.
create function public.rate_hit(p_key text, p_max integer, p_seconds integer)
returns boolean language plpgsql set search_path = '' as $$
declare v_hits integer; v_now timestamptz := clock_timestamp();
begin
  insert into public.rate_limits as r (key, resets) values (p_key, v_now + make_interval(secs => p_seconds))
  on conflict (key) do update set
    hits   = case when r.resets <= v_now then 1 else r.hits + 1 end,
    resets = case when r.resets <= v_now then excluded.resets else r.resets end
  returning hits into v_hits;
  -- faxina de vez em quando, sem esperar por linha que outro pedido está usando
  if random() < 0.02 then
    delete from public.rate_limits where key in
      (select key from public.rate_limits where resets < v_now limit 200 for update skip locked);
  end if;
  return v_hits <= p_max;
end $$;
revoke execute on function public.rate_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_hit(text, integer, integer) to service_role;

-- ---------- Funções ----------
-- handle_new_user só roda pelo gatilho do cadastro; não precisa ser chamável pela API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
alter function public.set_updated_at() set search_path = '';

-- ---------- Avisos no celular ----------
-- O servidor manda um pedido para o endereço gravado aqui: só vale o dos serviços de push dos navegadores.
alter table public.push_subscriptions add constraint push_endpoint_known check (
  char_length(endpoint) <= 2048 and endpoint ~
  '^https://([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)/'
) not valid;

-- Só o servidor marca lembrete como enviado. Pela API, uma pessoa podia marcar o de outra e calar o aviso dela.
revoke insert, update, delete on public.notified_reminders from anon, authenticated;

-- ---------- Registro repetido ----------
-- Chave criada na tela: se a resposta se perdeu e a pessoa tocou em Salvar de novo, o segundo pedido é o mesmo.
do $$
declare t text;
begin
  foreach t in array array['transactions', 'bills', 'tasks', 'events'] loop
    execute format('alter table public.%I add column client_key uuid', t);
    execute format('create unique index %I on public.%I (user_id, client_key) where client_key is not null', t || '_client_key_uidx', t);
  end loop;
end $$;

-- ---------- Reordenar tarefas numa gravação só ----------
create function public.reorder_tasks(p_ids bigint[])
returns void language sql set search_path = '' as $$
  update public.tasks t set position = o.n - 1
  from unnest(p_ids) with ordinality as o(id, n)
  where t.id = o.id and t.user_id = (select auth.uid()) and t.position is distinct from o.n - 1
$$;
revoke execute on function public.reorder_tasks(bigint[]) from public, anon;
grant execute on function public.reorder_tasks(bigint[]) to authenticated;

-- ---------- Políticas ----------
-- (select auth.uid()): o banco descobre quem pede uma vez por consulta, e não uma vez por linha.
do $$
declare t text;
begin
  foreach t in array array['banks','bill_payments','bills','categories','category_rules','credit_cards','events',
    'google_accounts','gym_folders','gym_routine_sets','gym_routines','gym_settings','gym_workout_sets','gym_workouts',
    'notified_reminders','panel_keys','passwords','planned_items','pluggy_items','push_subscriptions','subscriptions',
    'suggestions','task_categories','tasks','transactions'] loop
    execute format('alter policy own_rows on public.%I using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
alter policy own_rows on public.profiles using (id = (select auth.uid())) with check (id = (select auth.uid()));
alter policy delete_own on public.gym_exercises using (user_id = (select auth.uid()));
alter policy insert_own on public.gym_exercises with check (user_id = (select auth.uid()));
alter policy read_base_and_own on public.gym_exercises using (user_id is null or user_id = (select auth.uid()));
alter policy update_own on public.gym_exercises using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy own_rows on public.gym_routine_exercises using (user_id = (select auth.uid())) with check (
  user_id = (select auth.uid()) and exists (select 1 from public.gym_exercises e where e.id = exercise_id));
alter policy own_rows on public.gym_workout_exercises using (user_id = (select auth.uid())) with check (
  user_id = (select auth.uid()) and exists (select 1 from public.gym_exercises e where e.id = exercise_id));

-- Conta, cartão e categoria apontados por uma linha têm de ser da mesma pessoa. O exists passa pela política da
-- tabela apontada, então só enxerga o que é de quem está gravando.
alter policy own_rows on public.credit_cards with check (user_id = (select auth.uid())
  and (bank_id is null or exists (select 1 from public.banks b where b.id = bank_id)));
alter policy own_rows on public.transactions with check (user_id = (select auth.uid())
  and (bank_id is null or exists (select 1 from public.banks b where b.id = bank_id))
  and (card_id is null or exists (select 1 from public.credit_cards c where c.id = card_id))
  and (category_id is null or exists (select 1 from public.categories g where g.id = category_id)));
alter policy own_rows on public.bills with check (user_id = (select auth.uid())
  and (bank_id is null or exists (select 1 from public.banks b where b.id = bank_id))
  and (card_id is null or exists (select 1 from public.credit_cards c where c.id = card_id))
  and (category_id is null or exists (select 1 from public.categories g where g.id = category_id)));
alter policy own_rows on public.bill_payments with check (user_id = (select auth.uid())
  and (transaction_id is null or exists (select 1 from public.transactions x where x.id = transaction_id)));
alter policy own_rows on public.tasks with check (user_id = (select auth.uid())
  and (category_id is null or exists (select 1 from public.task_categories g where g.id = category_id)));
alter policy own_rows on public.gym_workouts with check (user_id = (select auth.uid())
  and (routine_id is null or exists (select 1 from public.gym_routines r where r.id = routine_id)));

-- ---------- Índices das chaves estrangeiras ----------
-- Apagar uma conta, um cartão ou uma categoria varria a tabela inteira para soltar as referências.
create index if not exists transactions_bank_idx on public.transactions (bank_id);
create index if not exists transactions_card_idx on public.transactions (card_id);
create index if not exists transactions_category_idx on public.transactions (category_id);
create index if not exists credit_cards_bank_idx on public.credit_cards (bank_id);
create index if not exists bills_bank_idx on public.bills (bank_id);
create index if not exists bills_card_idx on public.bills (card_id);
create index if not exists bills_category_idx on public.bills (category_id);
create index if not exists subscriptions_bank_idx on public.subscriptions (bank_id);
create index if not exists subscriptions_card_idx on public.subscriptions (card_id);
create index if not exists subscriptions_category_idx on public.subscriptions (category_id);
create index if not exists planned_items_bank_idx on public.planned_items (bank_id);
create index if not exists planned_items_card_idx on public.planned_items (card_id);
create index if not exists planned_items_category_idx on public.planned_items (category_id);
create index if not exists planned_items_transaction_idx on public.planned_items (transaction_id);
create index if not exists category_rules_category_idx on public.category_rules (category_id, user_id);
create index if not exists notified_reminders_user_idx on public.notified_reminders (user_id);
create index if not exists gym_routines_folder_idx on public.gym_routines (folder_id, user_id);
create index if not exists gym_routine_exercises_user_idx on public.gym_routine_exercises (user_id);
create index if not exists gym_routine_sets_user_idx on public.gym_routine_sets (user_id);
create index if not exists gym_workouts_routine_idx on public.gym_workouts (routine_id);
create index if not exists gym_workout_exercises_exercise_idx on public.gym_workout_exercises (exercise_id);
create index if not exists gym_workout_sets_user_idx on public.gym_workout_sets (user_id);

-- Índice repetido. Só sai se a restrição unique (user_id, item_id) existir mesmo: a tabela real nasceu diferente da
-- migração 15 (ver a 16), e o upsert de conectar banco precisa de um dos dois.
do $$
begin
  if exists (
    select 1 from pg_constraint c
    where c.conrelid = 'public.pluggy_items'::regclass and c.contype = 'u'
      and (select array_agg(a.attname::text order by a.attname) from unnest(c.conkey) k join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k)
          = array['item_id', 'user_id']
  ) then
    drop index if exists public.pluggy_items_user_item_uidx;
  end if;
end $$;

notify pgrst, 'reload schema';
