-- Onda 37 (Academia, etapa 3): editar um treino passado (substitui exercícios e séries numa transação).
-- Spec: docs/superpowers/specs/2026-12-15-academia-etapa3-historico-design.md
-- p = { id, title, notes, started_at, ended_at, exercises: [{ exercise_id, notes, sets: [{ weight_kg, reps }] }] }
create or replace function public.gym_update_workout(p jsonb)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  wid bigint := (p->>'id')::bigint;
begin
  if uid is null then
    raise exception 'Sessão expirada';
  end if;
  update gym_workouts
     set title = p->>'title', notes = nullif(p->>'notes', ''),
         started_at = (p->>'started_at')::timestamptz, ended_at = (p->>'ended_at')::timestamptz
   where id = wid and user_id = uid;
  if not found then
    raise exception 'Treino não encontrado';
  end if;
  delete from gym_workout_exercises where workout_id = wid and user_id = uid;
  perform gym_write_workout_children(wid, uid, p->'exercises');
  return wid;
end;
$$;
revoke all on function public.gym_update_workout(jsonb) from public, anon;
grant execute on function public.gym_update_workout(jsonb) to authenticated;
