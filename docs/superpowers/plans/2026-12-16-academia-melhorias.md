# Academia: melhorias (plano)

Spec: `docs/superpowers/specs/2026-12-16-academia-melhorias-design.md`. Branch `academia-melhorias`.
Execução direta autorizada pelo dono (sem parar para aprovar). Cada task termina em commit e linha no
ledger `.superpowers/sdd/progress.md`.

## Global Constraints
- Nenhum `—` ou `–` em texto visível (`rg "—|–" src`).
- Server Components leem, Server Actions mutam; RLS por `security invoker`.
- Migração só com `supabase db push --remote --yes` depois de conferida por SQL (OK do dono dado).
- Sem merge nem push sem o OK do dono.

## Tasks
1. **Migração 0031** (`supabase/migrations/20260701000031_gym_stats.sql`): `weekly_goal`, `gym_history_summary`,
   `gym_workout_records`, `gym_exercise_bests`, `gym_exercise_sessions`, `gym_week_counts`. Conferir com
   dados fictícios em transação desfeita contra as funções TS; aplicar.
2. **Camada de dados**: `getWorkoutContext` e `getWorkoutSummary` pelas funções novas (com comparação da
   mesma ficha); `getWorkoutsPage`, `getMonthWorkouts`, `getWorkoutWithRecords`, `getExercisePage`;
   server action `loadMoreWorkouts`; páginas de histórico, treino do histórico e exercício usando isso.
   Tirar `fetchHistoryRows` e `getAllWorkouts`.
3. **Evolução**: `src/lib/gym/stats.ts` (`muscleSets`, `weekStart`, `streak`, `calendarMonth`) com testes;
   `getEvolution(semana, mes)`; ação `setWeeklyGoal`; página `/academia/evolucao` e componente.
4. **Bonequinhos**: `src/lib/gym/figure/{poses,pick,render}.ts`, `ExerciseFigure`, troca de `ExerciseAvatar`,
   figura grande na página e no detalhe; galeria; testes da regra de postura.
5. **Conclusão, sinônimos, Fundo**: comparação e confete em `workout-done`; `synonyms.ts` no
   `filterExercises` com testes; tirar `BackgroundButton` da Academia.
6. **Offline**: treino recebe todas as fichas; `sw.js` com cache da Academia e mensagem de aquecer/limpar;
   aquecer na tela inicial; limpar ao sair. Teste com build local e servidor desligado.
7. **Conferência logada** (PC e 390 px) com itens TESTE apagados no fim; correções.
8. **Docs**: HANDOFF (seção nova), cofre, memória; pronto para o OK.
