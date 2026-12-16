-- Academia, melhorias de 16/12/2026: histórico e recordes calculados no banco (sem o teto de 1000 linhas
-- da API), telas carregando por partes e a meta semanal da tela Evolução.
-- Spec: docs/superpowers/specs/2026-12-16-academia-melhorias-design.md
-- Tudo security invoker: o RLS own_rows continua valendo; o filtro por auth.uid() é só para usar os índices.

alter table public.gym_settings
  add column if not exists weekly_goal smallint not null default 5 check (weekly_goal between 1 and 14);

-- ── Resumo do passado por exercício (treino ao vivo: "Anterior" e recordes) ──
-- last: séries do último treino com o exercício (se aparece duas vezes nele, junta as duas).
-- bests: máximo de reps por carga (carga vazia = 0), em ordem de carga. Mesma regra de buildHistory.
create or replace function public.gym_history_summary(p_before timestamptz default null)
returns table (exercise_id bigint, last_at timestamptz, last jsonb, bests jsonb)
language sql stable security invoker set search_path = public, pg_temp
as $$
  with s as (
    select w.id as workout_id, w.started_at, we.exercise_id, we.position as ex_pos, ws.position as set_pos,
           ws.weight_kg, coalesce(ws.weight_kg, 0) as kg, ws.reps
    from gym_workouts w
    join gym_workout_exercises we on we.workout_id = w.id
    join gym_workout_sets ws on ws.workout_exercise_id = we.id
    where w.user_id = auth.uid() and (p_before is null or w.started_at < p_before)
  ),
  latest as (
    select s.exercise_id, max(s.started_at) as last_at from s group by s.exercise_id
  ),
  last_sets as (
    select s.exercise_id,
           jsonb_agg(jsonb_build_object('weight_kg', s.weight_kg, 'reps', s.reps)
                     order by s.workout_id, s.ex_pos, s.set_pos) as last
    from s join latest l on l.exercise_id = s.exercise_id and l.last_at = s.started_at
    group by s.exercise_id
  ),
  per_kg as (
    select s.exercise_id, s.kg, max(s.reps) as reps from s group by s.exercise_id, s.kg
  ),
  bests as (
    select p.exercise_id, jsonb_agg(jsonb_build_array(p.kg, p.reps) order by p.kg) as bests
    from per_kg p group by p.exercise_id
  )
  select l.exercise_id, l.last_at, ls.last, b.bests
  from latest l
  join last_sets ls on ls.exercise_id = l.exercise_id
  join bests b on b.exercise_id = l.exercise_id;
$$;

-- ── Recordes de cada série dos treinos pedidos ──
-- Mesma regra de records.ts: anterior = treinos antes (início, id) + séries anteriores do mesmo treino.
-- Carga: maior que todas as anteriores (não vale para "só reps"). Reps: mais que todas as anteriores com
-- carga igual ou maior (só reps: mais que todas). Primeira vez com o exercício não conta.
create or replace function public.gym_workout_records(p_workout_ids bigint[])
returns table (workout_id bigint, exercise_id bigint, set_index integer, weight boolean, reps boolean)
language sql stable security invoker set search_path = public, pg_temp
as $$
  with t as (
    select w.id as workout_id, w.started_at, we.exercise_id, we.position as ex_pos, ws.position as set_pos,
           coalesce(ws.weight_kg, 0) as kg, ws.reps, e.kind,
           (row_number() over (partition by we.id order by ws.position, ws.id) - 1)::integer as set_index
    from gym_workouts w
    join gym_workout_exercises we on we.workout_id = w.id
    join gym_workout_sets ws on ws.workout_exercise_id = we.id
    join gym_exercises e on e.id = we.exercise_id
    where w.user_id = auth.uid() and w.id = any (p_workout_ids)
  ),
  calc as (
    select t.*, p.*
    from t
    cross join lateral (
      select bool_or((pw.started_at, pw.id) < (t.started_at, t.workout_id)) as counts,
             max(coalesce(ps.weight_kg, 0)) as max_kg,
             max(ps.reps) as max_reps,
             max(ps.reps) filter (where coalesce(ps.weight_kg, 0) >= t.kg) as max_reps_heavier
      from gym_workout_exercises pe
      join gym_workouts pw on pw.id = pe.workout_id
      join gym_workout_sets ps on ps.workout_exercise_id = pe.id
      where pe.user_id = auth.uid() and pe.exercise_id = t.exercise_id
        and ((pw.started_at, pw.id) < (t.started_at, t.workout_id)
             or (pw.id = t.workout_id and (pe.position, ps.position) < (t.ex_pos, t.set_pos)))
    ) p
  ),
  marked as (
    select c.workout_id, c.exercise_id, c.set_index,
           coalesce(c.kind = 'weight_reps' and c.kg > c.max_kg, false) as weight,
           coalesce(case when c.kind = 'reps' then c.reps > c.max_reps
                         else c.reps > c.max_reps_heavier end, false) as reps,
           coalesce(c.counts, false) as counts
    from calc c
  )
  select m.workout_id, m.exercise_id, m.set_index, m.weight, m.reps
  from marked m
  where m.counts and (m.weight or m.reps);
$$;

-- ── Página do exercício: melhores por carga e as últimas vezes ──
create or replace function public.gym_exercise_bests(p_exercise_id bigint)
returns table (weight_kg numeric, reps integer, at timestamptz)
language sql stable security invoker set search_path = public, pg_temp
as $$
  select distinct on (coalesce(ws.weight_kg, 0))
         coalesce(ws.weight_kg, 0) as weight_kg, ws.reps, w.started_at as at
  from gym_workout_exercises we
  join gym_workouts w on w.id = we.workout_id
  join gym_workout_sets ws on ws.workout_exercise_id = we.id
  where we.user_id = auth.uid() and we.exercise_id = p_exercise_id
  order by coalesce(ws.weight_kg, 0), ws.reps desc, w.started_at desc;
$$;

create or replace function public.gym_exercise_sessions(p_exercise_id bigint, p_limit integer default 10)
returns table (workout_id bigint, started_at timestamptz, title text, sets jsonb)
language sql stable security invoker set search_path = public, pg_temp
as $$
  select w.id, w.started_at, w.title,
         jsonb_agg(jsonb_build_object('weight_kg', ws.weight_kg, 'reps', ws.reps) order by we.position, ws.position)
  from gym_workout_exercises we
  join gym_workouts w on w.id = we.workout_id
  join gym_workout_sets ws on ws.workout_exercise_id = we.id
  where we.user_id = auth.uid() and we.exercise_id = p_exercise_id
  group by w.id, w.started_at, w.title
  order by w.started_at desc, w.id desc
  limit least(greatest(p_limit, 1), 100);
$$;

-- ── Treinos por semana (segunda a domingo, fuso de São Paulo), para a sequência da Evolução ──
create or replace function public.gym_week_counts()
returns table (week_start date, workouts integer)
language sql stable security invoker set search_path = public, pg_temp
as $$
  select date_trunc('week', w.started_at at time zone 'America/Sao_Paulo')::date, count(*)::integer
  from gym_workouts w
  where w.user_id = auth.uid()
  group by 1
  order by 1;
$$;

revoke all on function public.gym_history_summary(timestamptz) from public, anon;
revoke all on function public.gym_workout_records(bigint[]) from public, anon;
revoke all on function public.gym_exercise_bests(bigint) from public, anon;
revoke all on function public.gym_exercise_sessions(bigint, integer) from public, anon;
revoke all on function public.gym_week_counts() from public, anon;
grant execute on function public.gym_history_summary(timestamptz) to authenticated;
grant execute on function public.gym_workout_records(bigint[]) to authenticated;
grant execute on function public.gym_exercise_bests(bigint) to authenticated;
grant execute on function public.gym_exercise_sessions(bigint, integer) to authenticated;
grant execute on function public.gym_week_counts() to authenticated;
