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
