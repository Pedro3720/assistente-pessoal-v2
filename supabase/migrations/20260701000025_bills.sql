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
  updated_at    timestamptz not null default now(),
  -- chave composta para bill_payments referenciar a conta do MESMO usuário (a FK ignora o RLS)
  constraint bills_id_user_key unique (id, user_id)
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
  bill_id        bigint not null,
  -- sempre o primeiro dia do mês da ocorrência: o pagamento vale para o mês, não para o dia exato
  period         date not null check (extract(day from period) = 1),
  transaction_id bigint references public.transactions(id) on delete set null,
  auto           boolean not null default false,
  created_at     timestamptz not null default now(),
  unique (bill_id, period),
  foreign key (bill_id, user_id) references public.bills (id, user_id) on delete cascade
);
-- um lançamento paga no máximo uma ocorrência
create unique index if not exists bill_payments_transaction_idx
  on public.bill_payments (transaction_id) where transaction_id is not null;
create index if not exists bill_payments_user_period_idx on public.bill_payments (user_id, period);
alter table public.bill_payments enable row level security;
drop policy if exists "own_rows" on public.bill_payments;
create policy "own_rows" on public.bill_payments for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Cópia de assinaturas e de agendadas, sem duplicar.
-- Abordagem escolhida: a assinatura vira a conta mensal e a agendada do mês atual que tem o mesmo
-- nome (minúsculas, sem espaços nas pontas) NÃO é copiada como conta de uma vez; o pagamento dela
-- (se houver) é movido para a conta mensal. Assim o mês atual não aparece duas vezes em Próximos.
-- Além disso, a conta mensal começa no mês seguinte quando o dia de cobrança já passou, para não
-- nascer "Atrasada" (o pago automático só liga lançamentos gravados depois da migração).
insert into public.bills (user_id, description, amount, type, category_id, bank_id, card_id, repeat, due_date, active, legacy_source)
select s.user_id, s.name, s.amount, 'expense', s.category_id, s.bank_id, s.card_id, 'monthly',
       (make_date(
          extract(year from current_date)::int,
          extract(month from current_date)::int,
          least(coalesce(s.billing_day, 1),
                extract(day from (date_trunc('month', current_date) + interval '1 month - 1 day'))::int)
        ) + case when coalesce(s.billing_day, 1) < extract(day from current_date)::int
                 then interval '1 month' else interval '0' end)::date,
       s.active, 'subscription:' || s.id
  from public.subscriptions s
on conflict (legacy_source) where legacy_source is not null do nothing;

-- agendadas viram contas de uma vez, exceto as do mês atual que repetem o nome de uma assinatura do mesmo usuário
insert into public.bills (user_id, description, amount, type, category_id, bank_id, card_id, repeat, due_date, active, legacy_source)
select p.user_id, p.description, p.amount, p.type, p.category_id, p.bank_id, p.card_id, 'once', p.due_date, true, 'planned:' || p.id
  from public.planned_items p
 where not exists (
         select 1 from public.subscriptions s
          where s.user_id = p.user_id
            and lower(btrim(s.name)) = lower(btrim(p.description))
            -- só quando a conta mensal começa neste mês; se ela começa no mês seguinte, a agendada
            -- deste mês continua sendo a única ocorrência e é copiada normalmente
            and coalesce(s.billing_day, 1) >= extract(day from current_date)::int
            and p.due_date >= date_trunc('month', current_date)::date
            and p.due_date <  (date_trunc('month', current_date) + interval '1 month')::date
       )
on conflict (legacy_source) where legacy_source is not null do nothing;

-- pagamentos das agendadas copiadas (mês normalizado para o primeiro dia)
insert into public.bill_payments (user_id, bill_id, period, transaction_id, auto)
select p.user_id, b.id, date_trunc('month', p.due_date)::date, p.transaction_id, false
  from public.planned_items p
  join public.bills b on b.legacy_source = 'planned:' || p.id
 where p.transaction_id is not null
on conflict do nothing;

-- pagamento da agendada que não foi copiada (duplicava uma assinatura): vai para a conta mensal,
-- no mês da agendada (só se a conta mensal tiver ocorrência nesse mês, isto é, o mês atual ou depois)
insert into public.bill_payments (user_id, bill_id, period, transaction_id, auto)
select p.user_id, b.id, date_trunc('month', p.due_date)::date, p.transaction_id, false
  from public.planned_items p
  join public.subscriptions s
    on s.user_id = p.user_id and lower(btrim(s.name)) = lower(btrim(p.description))
  join public.bills b on b.legacy_source = 'subscription:' || s.id
 where p.transaction_id is not null
   and not exists (select 1 from public.bills x where x.legacy_source = 'planned:' || p.id)
   and p.due_date >= date_trunc('month', current_date)::date
   and p.due_date <  (date_trunc('month', current_date) + interval '1 month')::date
   and date_trunc('month', p.due_date)::date >= date_trunc('month', b.due_date)::date
on conflict do nothing;

notify pgrst, 'reload schema';
