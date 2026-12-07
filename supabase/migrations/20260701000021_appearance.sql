-- ============================================================
-- Assistente Pessoal v2: Migração 0021, fundo imersivo (Onda 22)
-- Preferências de fundo no perfil + Storage da foto própria
-- ============================================================

alter table public.profiles
  add column if not exists appearance jsonb not null default '{}'::jsonb;

-- Storage: bucket público de fundos; escrita, troca e remoção só na pasta {user_id}/
insert into storage.buckets (id, name, public) values ('backgrounds', 'backgrounds', true)
  on conflict (id) do nothing;

drop policy if exists "bg_public_read" on storage.objects;
create policy "bg_public_read" on storage.objects for select
  using (bucket_id = 'backgrounds');

drop policy if exists "bg_own_write" on storage.objects;
create policy "bg_own_write" on storage.objects for insert to authenticated
  with check (bucket_id = 'backgrounds' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "bg_own_update" on storage.objects;
create policy "bg_own_update" on storage.objects for update to authenticated
  using (bucket_id = 'backgrounds' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "bg_own_delete" on storage.objects;
create policy "bg_own_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'backgrounds' and (storage.foldername(name))[1] = auth.uid()::text);

notify pgrst, 'reload schema';
