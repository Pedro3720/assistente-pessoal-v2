-- Onda 25: junta as categorias repetidas (mesmo usuário, tipo e nome) e impede novas repetições.
-- A repetição veio de uma corrida em ensureDefaultCategories (contava e inseria sem trava).
-- Fica a categoria com ícone do catálogo (nome em minúsculas e hífens) e, no empate, a de menor id.
begin;

create temporary table cat_map on commit drop as
select id, keep_id from (
  select id,
         first_value(id) over (
           partition by user_id, kind, lower(btrim(name))
           order by (icon ~ '^[a-z0-9-]+$') desc, id
         ) as keep_id
  from public.categories
) r
where id <> keep_id;

update public.transactions   t set category_id = m.keep_id from cat_map m where t.category_id = m.id;
update public.subscriptions  s set category_id = m.keep_id from cat_map m where s.category_id = m.id;
update public.planned_items  p set category_id = m.keep_id from cat_map m where p.category_id = m.id;

delete from public.categories c using cat_map m where c.id = m.id;

alter table public.categories
  add column if not exists name_key text generated always as (lower(btrim(name))) stored;

create unique index if not exists categories_user_kind_name_key
  on public.categories (user_id, kind, name_key);

commit;

notify pgrst, 'reload schema';
