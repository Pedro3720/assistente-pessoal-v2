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
