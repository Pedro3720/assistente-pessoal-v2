-- Onda 35 (Academia, etapa 1): exercícios (lista base + do usuário), pastas e fichas.
-- Spec: docs/superpowers/specs/2026-12-15-academia-etapa1-base-design.md
-- Filhas têm user_id e FK composta (id, user_id) no pai, como em bills: a FK ignora o RLS,
-- então a chave composta garante que uma linha nunca aponte para o pai de outro usuário.

-- ── Exercícios ─────────────────────────────────────────────
create table if not exists public.gym_exercises (
  id                bigint generated always as identity primary key,
  user_id           uuid references auth.users(id) on delete cascade, -- null = lista base
  name              text not null check (char_length(name) between 1 and 80),
  equipment         text not null check (equipment in
                      ('barbell','dumbbell','machine','cable','smith','plate','kettlebell','bodyweight','other')),
  primary_muscle    text not null check (primary_muscle in
                      ('chest','lats','traps','lower_back','shoulders','biceps','triceps','forearms','abs',
                       'quads','hamstrings','glutes','calves','adductors','abductors')),
  secondary_muscles text[] not null default '{}',
  kind              text not null default 'weight_reps' check (kind in ('weight_reps','reps')),
  archived          boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create unique index if not exists gym_exercises_base_name_idx on public.gym_exercises (lower(name)) where user_id is null;
create index if not exists gym_exercises_user_idx on public.gym_exercises (user_id);
drop trigger if exists gym_exercises_set_updated_at on public.gym_exercises;
create trigger gym_exercises_set_updated_at before update on public.gym_exercises
  for each row execute function public.set_updated_at();
alter table public.gym_exercises enable row level security;
drop policy if exists "read_base_and_own" on public.gym_exercises;
create policy "read_base_and_own" on public.gym_exercises for select to authenticated
  using (user_id is null or user_id = auth.uid());
drop policy if exists "insert_own" on public.gym_exercises;
create policy "insert_own" on public.gym_exercises for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists "update_own" on public.gym_exercises;
create policy "update_own" on public.gym_exercises for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "delete_own" on public.gym_exercises;
create policy "delete_own" on public.gym_exercises for delete to authenticated
  using (user_id = auth.uid());

-- ── Pastas ─────────────────────────────────────────────────
create table if not exists public.gym_folders (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gym_folders_id_user_key unique (id, user_id)
);
create index if not exists gym_folders_user_idx on public.gym_folders (user_id, position);
drop trigger if exists gym_folders_set_updated_at on public.gym_folders;
create trigger gym_folders_set_updated_at before update on public.gym_folders
  for each row execute function public.set_updated_at();
alter table public.gym_folders enable row level security;
drop policy if exists "own_rows" on public.gym_folders;
create policy "own_rows" on public.gym_folders for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── Fichas ─────────────────────────────────────────────────
create table if not exists public.gym_routines (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  folder_id  bigint,
  name       text not null check (char_length(name) between 1 and 80),
  notes      text check (notes is null or char_length(notes) <= 1000),
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gym_routines_id_user_key unique (id, user_id),
  -- excluir a pasta leva as fichas para "Sem pasta" (só a coluna folder_id vira null)
  constraint gym_routines_folder_fk foreign key (folder_id, user_id)
    references public.gym_folders (id, user_id) on delete set null (folder_id)
);
create index if not exists gym_routines_user_idx on public.gym_routines (user_id, position);
drop trigger if exists gym_routines_set_updated_at on public.gym_routines;
create trigger gym_routines_set_updated_at before update on public.gym_routines
  for each row execute function public.set_updated_at();
alter table public.gym_routines enable row level security;
drop policy if exists "own_rows" on public.gym_routines;
create policy "own_rows" on public.gym_routines for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.gym_routine_exercises (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  routine_id  bigint not null,
  exercise_id bigint not null references public.gym_exercises(id) on delete restrict,
  position    integer not null default 0,
  notes       text check (notes is null or char_length(notes) <= 300),
  constraint gym_routine_exercises_id_user_key unique (id, user_id),
  constraint gym_routine_exercises_routine_fk foreign key (routine_id, user_id)
    references public.gym_routines (id, user_id) on delete cascade
);
create index if not exists gym_routine_exercises_routine_idx on public.gym_routine_exercises (routine_id, position);
create index if not exists gym_routine_exercises_exercise_idx on public.gym_routine_exercises (exercise_id);
alter table public.gym_routine_exercises enable row level security;
drop policy if exists "own_rows" on public.gym_routine_exercises;
create policy "own_rows" on public.gym_routine_exercises for all to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.gym_exercises e
                where e.id = exercise_id and (e.user_id is null or e.user_id = auth.uid()))
  );

create table if not exists public.gym_routine_sets (
  id                  bigint generated always as identity primary key,
  user_id             uuid not null default auth.uid() references auth.users(id) on delete cascade,
  routine_exercise_id bigint not null,
  position            integer not null default 0,
  weight_kg           numeric(6,2) check (weight_kg is null or weight_kg >= 0),
  reps                integer check (reps is null or reps >= 0),
  constraint gym_routine_sets_parent_fk foreign key (routine_exercise_id, user_id)
    references public.gym_routine_exercises (id, user_id) on delete cascade
);
create index if not exists gym_routine_sets_parent_idx on public.gym_routine_sets (routine_exercise_id, position);
alter table public.gym_routine_sets enable row level security;
drop policy if exists "own_rows" on public.gym_routine_sets;
create policy "own_rows" on public.gym_routine_sets for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── Salvar ficha numa transação ────────────────────────────
-- p = { id?, name, notes, folder_id, exercises: [{ exercise_id, notes, sets: [{ weight_kg, reps }] }] }
-- security invoker: roda como o usuário, então o RLS vale em todas as escritas.
create or replace function public.gym_save_routine(p jsonb)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid  uuid := auth.uid();
  rid  bigint;
  ex   jsonb;
  st   jsonb;
  reid bigint;
  epos integer := 0;
  spos integer;
begin
  if uid is null then
    raise exception 'Sessão expirada';
  end if;
  if nullif(p->>'id', '') is not null then
    rid := (p->>'id')::bigint;
    update gym_routines
       set name = p->>'name', notes = nullif(p->>'notes', ''), folder_id = nullif(p->>'folder_id', '')::bigint
     where id = rid and user_id = uid;
    if not found then
      raise exception 'Ficha não encontrada';
    end if;
    delete from gym_routine_exercises where routine_id = rid and user_id = uid;
  else
    insert into gym_routines (user_id, name, notes, folder_id, position)
    values (uid, p->>'name', nullif(p->>'notes', ''), nullif(p->>'folder_id', '')::bigint,
            coalesce((select min(position) from gym_routines where user_id = uid), 0) - 1)
    returning id into rid;
  end if;

  for ex in select value from jsonb_array_elements(coalesce(p->'exercises', '[]'::jsonb)) loop
    insert into gym_routine_exercises (user_id, routine_id, exercise_id, position, notes)
    values (uid, rid, (ex->>'exercise_id')::bigint, epos, nullif(ex->>'notes', ''))
    returning id into reid;
    spos := 0;
    for st in select value from jsonb_array_elements(coalesce(ex->'sets', '[]'::jsonb)) loop
      insert into gym_routine_sets (user_id, routine_exercise_id, position, weight_kg, reps)
      values (uid, reid, spos, nullif(st->>'weight_kg', '')::numeric, nullif(st->>'reps', '')::integer);
      spos := spos + 1;
    end loop;
    epos := epos + 1;
  end loop;

  return rid;
end;
$$;
revoke all on function public.gym_save_routine(jsonb) from public, anon;
grant execute on function public.gym_save_routine(jsonb) to authenticated;

-- ── Lista base (nomes como se fala nas academias daqui; equipamento entre parênteses) ──
insert into public.gym_exercises (user_id, name, equipment, primary_muscle, secondary_muscles, kind) values
-- Peito
(null, 'Supino Reto (Barra)', 'barbell', 'chest', '{triceps,shoulders}', 'weight_reps'),
(null, 'Supino Reto (Halter)', 'dumbbell', 'chest', '{triceps,shoulders}', 'weight_reps'),
(null, 'Supino Reto (Máquina)', 'machine', 'chest', '{triceps,shoulders}', 'weight_reps'),
(null, 'Supino Reto (Smith)', 'smith', 'chest', '{triceps,shoulders}', 'weight_reps'),
(null, 'Supino Inclinado (Barra)', 'barbell', 'chest', '{shoulders,triceps}', 'weight_reps'),
(null, 'Supino Inclinado (Halter)', 'dumbbell', 'chest', '{shoulders,triceps}', 'weight_reps'),
(null, 'Supino Inclinado (Máquina)', 'machine', 'chest', '{shoulders,triceps}', 'weight_reps'),
(null, 'Supino Inclinado (Smith)', 'smith', 'chest', '{shoulders,triceps}', 'weight_reps'),
(null, 'Supino Declinado (Barra)', 'barbell', 'chest', '{triceps}', 'weight_reps'),
(null, 'Supino Declinado (Halter)', 'dumbbell', 'chest', '{triceps}', 'weight_reps'),
(null, 'Supino Declinado (Máquina)', 'machine', 'chest', '{triceps}', 'weight_reps'),
(null, 'Crucifixo Reto (Halter)', 'dumbbell', 'chest', '{shoulders}', 'weight_reps'),
(null, 'Crucifixo Inclinado (Halter)', 'dumbbell', 'chest', '{shoulders}', 'weight_reps'),
(null, 'Crucifixo (Máquina)', 'machine', 'chest', '{shoulders}', 'weight_reps'),
(null, 'Crucifixo (Polia)', 'cable', 'chest', '{shoulders}', 'weight_reps'),
(null, 'Crossover (Polia)', 'cable', 'chest', '{shoulders}', 'weight_reps'),
(null, 'Crossover Baixo (Polia)', 'cable', 'chest', '{shoulders}', 'weight_reps'),
(null, 'Pullover (Halter)', 'dumbbell', 'chest', '{lats,triceps}', 'weight_reps'),
(null, 'Flexão de Braço (Peso do corpo)', 'bodyweight', 'chest', '{triceps,shoulders}', 'reps'),
(null, 'Flexão Inclinada (Peso do corpo)', 'bodyweight', 'chest', '{triceps,shoulders}', 'reps'),
(null, 'Flexão Declinada (Peso do corpo)', 'bodyweight', 'chest', '{shoulders,triceps}', 'reps'),
-- Dorsais
(null, 'Puxada Frontal (Polia)', 'cable', 'lats', '{biceps,traps}', 'weight_reps'),
(null, 'Puxada Frontal (Máquina)', 'machine', 'lats', '{biceps,traps}', 'weight_reps'),
(null, 'Puxada Frontal Pegada Fechada (Polia)', 'cable', 'lats', '{biceps}', 'weight_reps'),
(null, 'Puxada Supinada (Polia)', 'cable', 'lats', '{biceps}', 'weight_reps'),
(null, 'Puxada Unilateral (Polia)', 'cable', 'lats', '{biceps}', 'weight_reps'),
(null, 'Barra Fixa (Peso do corpo)', 'bodyweight', 'lats', '{biceps,traps}', 'reps'),
(null, 'Barra Fixa Supinada (Peso do corpo)', 'bodyweight', 'lats', '{biceps}', 'reps'),
(null, 'Remada Curvada (Barra)', 'barbell', 'lats', '{traps,biceps,lower_back}', 'weight_reps'),
(null, 'Remada Curvada (Halter)', 'dumbbell', 'lats', '{traps,biceps}', 'weight_reps'),
(null, 'Remada Curvada (Smith)', 'smith', 'lats', '{traps,biceps}', 'weight_reps'),
(null, 'Remada Unilateral (Halter)', 'dumbbell', 'lats', '{traps,biceps}', 'weight_reps'),
(null, 'Remada Unilateral (Polia)', 'cable', 'lats', '{traps,biceps}', 'weight_reps'),
(null, 'Remada Baixa (Polia)', 'cable', 'lats', '{traps,biceps}', 'weight_reps'),
(null, 'Remada Sentada (Máquina)', 'machine', 'lats', '{traps,biceps}', 'weight_reps'),
(null, 'Remada Cavalinho (Barra)', 'barbell', 'lats', '{traps,biceps}', 'weight_reps'),
(null, 'Remada (Kettlebell)', 'kettlebell', 'lats', '{traps,biceps}', 'weight_reps'),
(null, 'Pulldown Braços Estendidos (Polia)', 'cable', 'lats', '{triceps}', 'weight_reps'),
(null, 'Pullover (Polia)', 'cable', 'lats', '{chest}', 'weight_reps'),
(null, 'Remada Invertida (Peso do corpo)', 'bodyweight', 'lats', '{traps,biceps}', 'reps'),
-- Trapézio
(null, 'Encolhimento (Barra)', 'barbell', 'traps', '{forearms}', 'weight_reps'),
(null, 'Encolhimento (Halter)', 'dumbbell', 'traps', '{forearms}', 'weight_reps'),
(null, 'Encolhimento (Smith)', 'smith', 'traps', '{forearms}', 'weight_reps'),
(null, 'Encolhimento (Máquina)', 'machine', 'traps', '{forearms}', 'weight_reps'),
(null, 'Remada Alta (Barra)', 'barbell', 'traps', '{shoulders,biceps}', 'weight_reps'),
(null, 'Remada Alta (Polia)', 'cable', 'traps', '{shoulders,biceps}', 'weight_reps'),
-- Lombar
(null, 'Levantamento Terra (Barra)', 'barbell', 'lower_back', '{glutes,hamstrings,traps}', 'weight_reps'),
(null, 'Bom Dia (Barra)', 'barbell', 'lower_back', '{hamstrings,glutes}', 'weight_reps'),
(null, 'Hiperextensão Lombar (Peso do corpo)', 'bodyweight', 'lower_back', '{glutes,hamstrings}', 'reps'),
(null, 'Hiperextensão Lombar (Anilha)', 'plate', 'lower_back', '{glutes,hamstrings}', 'weight_reps'),
(null, 'Superman (Peso do corpo)', 'bodyweight', 'lower_back', '{glutes}', 'reps'),
-- Ombros
(null, 'Desenvolvimento (Barra)', 'barbell', 'shoulders', '{triceps}', 'weight_reps'),
(null, 'Desenvolvimento (Halter)', 'dumbbell', 'shoulders', '{triceps}', 'weight_reps'),
(null, 'Desenvolvimento (Máquina)', 'machine', 'shoulders', '{triceps}', 'weight_reps'),
(null, 'Desenvolvimento (Smith)', 'smith', 'shoulders', '{triceps}', 'weight_reps'),
(null, 'Desenvolvimento (Kettlebell)', 'kettlebell', 'shoulders', '{triceps}', 'weight_reps'),
(null, 'Desenvolvimento Arnold (Halter)', 'dumbbell', 'shoulders', '{triceps}', 'weight_reps'),
(null, 'Elevação Lateral (Halter)', 'dumbbell', 'shoulders', '{traps}', 'weight_reps'),
(null, 'Elevação Lateral (Polia)', 'cable', 'shoulders', '{traps}', 'weight_reps'),
(null, 'Elevação Lateral (Máquina)', 'machine', 'shoulders', '{traps}', 'weight_reps'),
(null, 'Elevação Frontal (Halter)', 'dumbbell', 'shoulders', '{chest}', 'weight_reps'),
(null, 'Elevação Frontal (Anilha)', 'plate', 'shoulders', '{chest}', 'weight_reps'),
(null, 'Elevação Frontal (Polia)', 'cable', 'shoulders', '{chest}', 'weight_reps'),
(null, 'Crucifixo Inverso (Halter)', 'dumbbell', 'shoulders', '{traps}', 'weight_reps'),
(null, 'Crucifixo Inverso (Máquina)', 'machine', 'shoulders', '{traps}', 'weight_reps'),
(null, 'Crucifixo Inverso (Polia)', 'cable', 'shoulders', '{traps}', 'weight_reps'),
(null, 'Face Pull (Polia)', 'cable', 'shoulders', '{traps}', 'weight_reps'),
-- Bíceps
(null, 'Rosca Direta (Barra)', 'barbell', 'biceps', '{forearms}', 'weight_reps'),
(null, 'Rosca Barra W (Barra)', 'barbell', 'biceps', '{forearms}', 'weight_reps'),
(null, 'Rosca Direta (Polia)', 'cable', 'biceps', '{forearms}', 'weight_reps'),
(null, 'Rosca Alternada (Halter)', 'dumbbell', 'biceps', '{forearms}', 'weight_reps'),
(null, 'Rosca Martelo (Halter)', 'dumbbell', 'biceps', '{forearms}', 'weight_reps'),
(null, 'Rosca Martelo (Polia)', 'cable', 'biceps', '{forearms}', 'weight_reps'),
(null, 'Rosca Concentrada (Halter)', 'dumbbell', 'biceps', '{}', 'weight_reps'),
(null, 'Rosca Inclinada (Halter)', 'dumbbell', 'biceps', '{}', 'weight_reps'),
(null, 'Rosca Scott (Barra)', 'barbell', 'biceps', '{}', 'weight_reps'),
(null, 'Rosca Scott (Halter)', 'dumbbell', 'biceps', '{}', 'weight_reps'),
(null, 'Rosca Scott (Máquina)', 'machine', 'biceps', '{}', 'weight_reps'),
(null, 'Rosca 21 (Barra)', 'barbell', 'biceps', '{forearms}', 'weight_reps'),
-- Tríceps
(null, 'Tríceps Pulley com Barra (Polia)', 'cable', 'triceps', '{}', 'weight_reps'),
(null, 'Tríceps Corda (Polia)', 'cable', 'triceps', '{}', 'weight_reps'),
(null, 'Tríceps Francês (Halter)', 'dumbbell', 'triceps', '{}', 'weight_reps'),
(null, 'Tríceps Francês (Polia)', 'cable', 'triceps', '{}', 'weight_reps'),
(null, 'Tríceps Testa (Barra)', 'barbell', 'triceps', '{}', 'weight_reps'),
(null, 'Tríceps Testa (Halter)', 'dumbbell', 'triceps', '{}', 'weight_reps'),
(null, 'Tríceps Coice (Halter)', 'dumbbell', 'triceps', '{}', 'weight_reps'),
(null, 'Tríceps Coice (Polia)', 'cable', 'triceps', '{}', 'weight_reps'),
(null, 'Tríceps (Máquina)', 'machine', 'triceps', '{}', 'weight_reps'),
(null, 'Supino Fechado (Barra)', 'barbell', 'triceps', '{chest,shoulders}', 'weight_reps'),
(null, 'Paralelas (Peso do corpo)', 'bodyweight', 'triceps', '{chest,shoulders}', 'reps'),
(null, 'Mergulho no Banco (Peso do corpo)', 'bodyweight', 'triceps', '{chest,shoulders}', 'reps'),
-- Antebraços
(null, 'Rosca de Punho (Barra)', 'barbell', 'forearms', '{}', 'weight_reps'),
(null, 'Rosca de Punho (Halter)', 'dumbbell', 'forearms', '{}', 'weight_reps'),
(null, 'Rosca de Punho Inversa (Barra)', 'barbell', 'forearms', '{}', 'weight_reps'),
(null, 'Rosca Inversa (Barra)', 'barbell', 'forearms', '{biceps}', 'weight_reps'),
-- Abdômen
(null, 'Abdominal Supra (Peso do corpo)', 'bodyweight', 'abs', '{}', 'reps'),
(null, 'Abdominal Infra (Peso do corpo)', 'bodyweight', 'abs', '{}', 'reps'),
(null, 'Abdominal Oblíquo (Peso do corpo)', 'bodyweight', 'abs', '{}', 'reps'),
(null, 'Abdominal Bicicleta (Peso do corpo)', 'bodyweight', 'abs', '{}', 'reps'),
(null, 'Abdominal Remador (Peso do corpo)', 'bodyweight', 'abs', '{}', 'reps'),
(null, 'Elevação de Pernas na Barra (Peso do corpo)', 'bodyweight', 'abs', '{forearms}', 'reps'),
(null, 'Elevação de Pernas Deitado (Peso do corpo)', 'bodyweight', 'abs', '{}', 'reps'),
(null, 'Abdominal (Máquina)', 'machine', 'abs', '{}', 'weight_reps'),
(null, 'Abdominal Ajoelhado (Polia)', 'cable', 'abs', '{}', 'weight_reps'),
(null, 'Giro Russo (Anilha)', 'plate', 'abs', '{}', 'weight_reps'),
(null, 'Roda Abdominal (Outro)', 'other', 'abs', '{shoulders,lats}', 'reps'),
-- Quadríceps
(null, 'Agachamento Livre (Barra)', 'barbell', 'quads', '{glutes,hamstrings,lower_back}', 'weight_reps'),
(null, 'Agachamento Frontal (Barra)', 'barbell', 'quads', '{glutes,abs}', 'weight_reps'),
(null, 'Agachamento (Smith)', 'smith', 'quads', '{glutes,hamstrings}', 'weight_reps'),
(null, 'Agachamento (Peso do corpo)', 'bodyweight', 'quads', '{glutes}', 'reps'),
(null, 'Agachamento Goblet (Halter)', 'dumbbell', 'quads', '{glutes}', 'weight_reps'),
(null, 'Agachamento Goblet (Kettlebell)', 'kettlebell', 'quads', '{glutes}', 'weight_reps'),
(null, 'Agachamento Búlgaro (Halter)', 'dumbbell', 'quads', '{glutes,hamstrings}', 'weight_reps'),
(null, 'Agachamento Hack (Máquina)', 'machine', 'quads', '{glutes}', 'weight_reps'),
(null, 'Agachamento Sumô (Halter)', 'dumbbell', 'quads', '{adductors,glutes}', 'weight_reps'),
(null, 'Leg Press 45° (Máquina)', 'machine', 'quads', '{glutes,hamstrings}', 'weight_reps'),
(null, 'Leg Press Horizontal (Máquina)', 'machine', 'quads', '{glutes,hamstrings}', 'weight_reps'),
(null, 'Cadeira Extensora (Máquina)', 'machine', 'quads', '{}', 'weight_reps'),
(null, 'Afundo (Halter)', 'dumbbell', 'quads', '{glutes,hamstrings}', 'weight_reps'),
(null, 'Afundo (Barra)', 'barbell', 'quads', '{glutes,hamstrings}', 'weight_reps'),
(null, 'Afundo (Smith)', 'smith', 'quads', '{glutes,hamstrings}', 'weight_reps'),
(null, 'Passada (Halter)', 'dumbbell', 'quads', '{glutes,hamstrings}', 'weight_reps'),
-- Posteriores de coxa
(null, 'Mesa Flexora (Máquina)', 'machine', 'hamstrings', '{calves}', 'weight_reps'),
(null, 'Cadeira Flexora (Máquina)', 'machine', 'hamstrings', '{}', 'weight_reps'),
(null, 'Flexora em Pé (Máquina)', 'machine', 'hamstrings', '{}', 'weight_reps'),
(null, 'Stiff (Barra)', 'barbell', 'hamstrings', '{glutes,lower_back}', 'weight_reps'),
(null, 'Stiff (Halter)', 'dumbbell', 'hamstrings', '{glutes,lower_back}', 'weight_reps'),
(null, 'Terra Romeno (Barra)', 'barbell', 'hamstrings', '{glutes,lower_back}', 'weight_reps'),
-- Glúteos
(null, 'Elevação Pélvica (Barra)', 'barbell', 'glutes', '{hamstrings}', 'weight_reps'),
(null, 'Elevação Pélvica (Máquina)', 'machine', 'glutes', '{hamstrings}', 'weight_reps'),
(null, 'Elevação Pélvica (Smith)', 'smith', 'glutes', '{hamstrings}', 'weight_reps'),
(null, 'Ponte de Glúteo (Peso do corpo)', 'bodyweight', 'glutes', '{hamstrings}', 'reps'),
(null, 'Coice na Polia (Polia)', 'cable', 'glutes', '{hamstrings}', 'weight_reps'),
(null, 'Glúteo Quatro Apoios (Máquina)', 'machine', 'glutes', '{hamstrings}', 'weight_reps'),
(null, 'Levantamento Terra Sumô (Barra)', 'barbell', 'glutes', '{adductors,hamstrings,quads}', 'weight_reps'),
(null, 'Subida no Banco (Halter)', 'dumbbell', 'glutes', '{quads}', 'weight_reps'),
(null, 'Swing (Kettlebell)', 'kettlebell', 'glutes', '{hamstrings,lower_back}', 'weight_reps'),
-- Panturrilhas
(null, 'Panturrilha em Pé (Máquina)', 'machine', 'calves', '{}', 'weight_reps'),
(null, 'Panturrilha Sentado (Máquina)', 'machine', 'calves', '{}', 'weight_reps'),
(null, 'Panturrilha no Leg Press (Máquina)', 'machine', 'calves', '{}', 'weight_reps'),
(null, 'Panturrilha em Pé (Smith)', 'smith', 'calves', '{}', 'weight_reps'),
(null, 'Panturrilha em Pé (Halter)', 'dumbbell', 'calves', '{}', 'weight_reps'),
(null, 'Panturrilha (Peso do corpo)', 'bodyweight', 'calves', '{}', 'reps'),
-- Adutores
(null, 'Cadeira Adutora (Máquina)', 'machine', 'adductors', '{}', 'weight_reps'),
(null, 'Adução na Polia (Polia)', 'cable', 'adductors', '{}', 'weight_reps'),
-- Abdutores
(null, 'Cadeira Abdutora (Máquina)', 'machine', 'abductors', '{glutes}', 'weight_reps'),
(null, 'Abdução na Polia (Polia)', 'cable', 'abductors', '{glutes}', 'weight_reps'),
(null, 'Abdução Deitado (Peso do corpo)', 'bodyweight', 'abductors', '{glutes}', 'reps')
on conflict do nothing;
