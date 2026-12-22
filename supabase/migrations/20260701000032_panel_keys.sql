-- ============================================================
-- Assistente Pessoal v2, migração 0032: chave do painel do celular
-- Só o SHA-256 da chave fica no banco. Uma chave por conta; apagar a linha cancela.
-- ============================================================
create table if not exists public.panel_keys (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  key_hash     text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);

alter table public.panel_keys enable row level security;
drop policy if exists "own_rows" on public.panel_keys;
create policy "own_rows" on public.panel_keys for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Tabela nova pode nascer sem acesso pela API; estas são as permissões de que o Perfil e a rota precisam.
revoke all on public.panel_keys from anon;
grant select, insert, update, delete on public.panel_keys to authenticated;
grant select, update on public.panel_keys to service_role;

notify pgrst, 'reload schema';
