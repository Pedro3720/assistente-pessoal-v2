-- Onda 36 (Academia, etapa 2): treinos feitos, séries e ajuste do descanso.
-- Spec: docs/superpowers/specs/2026-12-15-academia-etapa2-treino-ao-vivo-design.md
-- Recordes não são gravados: saem das séries salvas (editar ou excluir um treino recalcula sozinho).

create table if not exists public.gym_settings (
  user_id      uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  rest_seconds integer not null default 90 check (rest_seconds between 15 and 900),
  updated_at   timestamptz not null default now()
);
drop trigger if exists gym_settings_set_updated_at on public.gym_settings;
create trigger gym_settings_set_updated_at before update on public.gym_settings
  for each row execute function public.set_updated_at();
alter table public.gym_settings enable row level security;
drop policy if exists "own_rows" on public.gym_settings;
create policy "own_rows" on public.gym_settings for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.gym_workouts (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id  uuid not null unique, -- gerado no aparelho ao iniciar: reenvio não duplica
  routine_id bigint references public.gym_routines(id) on delete set null,
  title      text not null check (char_length(title) between 1 and 80),
  notes      text check (notes is null or char_length(notes) <= 2000),
  started_at timestamptz not null,
  ended_at   timestamptz not null,
  created_at timestamptz not null default now(),
  constraint gym_workouts_id_user_key unique (id, user_id),
  constraint gym_workouts_time_check check (ended_at >= started_at)
);
create index if not exists gym_workouts_user_idx on public.gym_workouts (user_id, started_at desc);
alter table public.gym_workouts enable row level security;
drop policy if exists "own_rows" on public.gym_workouts;
create policy "own_rows" on public.gym_workouts for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.gym_workout_exercises (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  workout_id  bigint not null,
  exercise_id bigint not null references public.gym_exercises(id) on delete restrict,
  position    integer not null default 0,
  notes       text check (notes is null or char_length(notes) <= 500),
  constraint gym_workout_exercises_id_user_key unique (id, user_id),
  constraint gym_workout_exercises_workout_fk foreign key (workout_id, user_id)
    references public.gym_workouts (id, user_id) on delete cascade
);
create index if not exists gym_workout_exercises_workout_idx on public.gym_workout_exercises (workout_id, position);
create index if not exists gym_workout_exercises_exercise_idx on public.gym_workout_exercises (user_id, exercise_id);
alter table public.gym_workout_exercises enable row level security;
drop policy if exists "own_rows" on public.gym_workout_exercises;
create policy "own_rows" on public.gym_workout_exercises for all to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.gym_exercises e
                where e.id = exercise_id and (e.user_id is null or e.user_id = auth.uid()))
  );

create table if not exists public.gym_workout_sets (
  id                  bigint generated always as identity primary key,
  user_id             uuid not null default auth.uid() references auth.users(id) on delete cascade,
  workout_exercise_id bigint not null,
  position            integer not null default 0,
  weight_kg           numeric(6,2) check (weight_kg is null or weight_kg >= 0),
  reps                integer not null check (reps >= 0),
  constraint gym_workout_sets_parent_fk foreign key (workout_exercise_id, user_id)
    references public.gym_workout_exercises (id, user_id) on delete cascade
);
create index if not exists gym_workout_sets_parent_idx on public.gym_workout_sets (workout_exercise_id, position);
alter table public.gym_workout_sets enable row level security;
drop policy if exists "own_rows" on public.gym_workout_sets;
create policy "own_rows" on public.gym_workout_sets for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Grava os exercícios e séries de um treino (usada para criar e, na etapa 3, para editar).
create or replace function public.gym_write_workout_children(wid bigint, uid uuid, exercises jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  ex   jsonb;
  st   jsonb;
  weid bigint;
  epos integer := 0;
  spos integer;
begin
  for ex in select value from jsonb_array_elements(coalesce(exercises, '[]'::jsonb)) loop
    insert into gym_workout_exercises (user_id, workout_id, exercise_id, position, notes)
    values (uid, wid, (ex->>'exercise_id')::bigint, epos, nullif(ex->>'notes', ''))
    returning id into weid;
    spos := 0;
    for st in select value from jsonb_array_elements(coalesce(ex->'sets', '[]'::jsonb)) loop
      insert into gym_workout_sets (user_id, workout_exercise_id, position, weight_kg, reps)
      values (uid, weid, spos, nullif(st->>'weight_kg', '')::numeric, (st->>'reps')::integer);
      spos := spos + 1;
    end loop;
    epos := epos + 1;
  end loop;
end;
$$;
revoke all on function public.gym_write_workout_children(bigint, uuid, jsonb) from public, anon;
grant execute on function public.gym_write_workout_children(bigint, uuid, jsonb) to authenticated;

-- p = { client_id, routine_id, title, notes, started_at, ended_at, exercises: [{ exercise_id, notes, sets: [{ weight_kg, reps }] }] }
-- Idempotente: o mesmo client_id devolve o treino já salvo.
create or replace function public.gym_save_workout(p jsonb)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  wid bigint;
  rid bigint := nullif(p->>'routine_id', '')::bigint;
begin
  if uid is null then
    raise exception 'Sessão expirada';
  end if;
  select id into wid from gym_workouts where client_id = (p->>'client_id')::uuid and user_id = uid;
  if wid is not null then
    return wid;
  end if;
  -- a ficha pode ter sido excluída enquanto o treino estava aberto
  if rid is not null and not exists (select 1 from gym_routines where id = rid and user_id = uid) then
    rid := null;
  end if;
  insert into gym_workouts (user_id, client_id, routine_id, title, notes, started_at, ended_at)
  values (uid, (p->>'client_id')::uuid, rid, p->>'title', nullif(p->>'notes', ''),
          (p->>'started_at')::timestamptz, (p->>'ended_at')::timestamptz)
  returning id into wid;
  perform gym_write_workout_children(wid, uid, p->'exercises');
  return wid;
end;
$$;
revoke all on function public.gym_save_workout(jsonb) from public, anon;
grant execute on function public.gym_save_workout(jsonb) to authenticated;
