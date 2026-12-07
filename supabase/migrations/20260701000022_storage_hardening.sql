-- ============================================================
-- Assistente Pessoal v2: Migração 0022, endurecimento do Storage (revisão da Onda 22)
-- 1) Leitura pela API (listar, baixar autenticado) só na própria pasta {user_id}/.
--    As URLs públicas (/storage/v1/object/public/...) continuam funcionando, porque
--    bucket público serve o arquivo sem passar pelas políticas de select.
--    Antes, a política de leitura valia para qualquer visitante (até sem login) e
--    permitia listar as pastas e os arquivos de todos os usuários.
-- 2) Bucket backgrounds ganha os mesmos limites dos outros: 5 MB e só imagem.
-- ============================================================

-- backgrounds
update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
 where id = 'backgrounds';

drop policy if exists "bg_public_read" on storage.objects;
drop policy if exists "bg_own_read" on storage.objects;
create policy "bg_own_read" on storage.objects for select to authenticated
  using (bucket_id = 'backgrounds' and (storage.foldername(name))[1] = auth.uid()::text);

-- avatars (mesmo padrão da migração 0005)
drop policy if exists "avatar_public_read" on storage.objects;
drop policy if exists "avatar_own_read" on storage.objects;
create policy "avatar_own_read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- suggestions (mesmo padrão)
drop policy if exists "sugg_public_read" on storage.objects;
drop policy if exists "sugg_own_read" on storage.objects;
create policy "sugg_own_read" on storage.objects for select to authenticated
  using (bucket_id = 'suggestions' and (storage.foldername(name))[1] = auth.uid()::text);

notify pgrst, 'reload schema';
