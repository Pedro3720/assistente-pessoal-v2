# Academia, Etapa 2 (treino ao vivo): plano de implementação

> Execução inline na noite de 15/12/2026 (autorizada pelo dono). Spec: `docs/superpowers/specs/2026-12-15-academia-etapa2-treino-ao-vivo-design.md`.

**Goal:** treinar pela ficha (ou livre) no celular, com séries preenchidas pela última vez, descanso com bipe e vibração, recordes e envio seguro ao Supabase.

**Architecture:** o treino ativo vive no `localStorage` (por usuário) e é editado por funções puras em `src/lib/gym/`. A página `/academia/treino` lê no servidor o contexto (exercícios, histórico resumido, descanso) e, com `?ficha=ID` ou `?livre=1`, monta o treino no cliente. Concluir envia `gym_save_workout` com `client_id`; falhou, vai para a fila de pendentes.

## Global Constraints
- Sem travessões em texto visível. Datas em fuso de São Paulo. Janelas com `GlassSheet`. Sem merge nem push.

## Tasks
1. **Migração 0028** (`gym_settings`, `gym_workouts`, `gym_workout_exercises`, `gym_workout_sets`, `gym_save_workout`, `gym_write_workout_children`), aplicada e testada por SQL com rollback.
2. **Regras puras + testes** (`scripts/academia-treino.test.mjs`):
   - `records.ts`: `Best = [kg, maxReps]`, `checkRecord(bests, set, kind)`, `addBest(bests, set)`, `workoutRecords(priorBests, exercises)`.
   - `previous.ts`: `buildHistory(rows)` (última vez + bests + data por exercício), `suggestion(history, plan, i)`.
   - `workout-state.ts`: `startWorkout`, `addExercises`, `removeExercise`, `replaceExercise`, `moveExercise`, `addSet`, `removeSet`, `editSet`, `toggleDone`, `summary`, `undoneCount`, `toPayload`, `routineFromWorkout`, `differsFromRoutine`.
   - `rest-timer.ts`: `restRemaining`, `adjustRest`, `formatClock`.
   - `keypad.ts`: `applyKey(text, key, opts)`.
   - `storage.ts`: treino ativo e pendentes por usuário, versão 1, evento `zenite-gym-change`.
3. **Leituras e ações**: `getWorkoutContext()`, `getRestSeconds()`, `getWorkoutSummary(id)`; ações `saveWorkout`, `setRestSeconds`.
4. **Tela do treino** `/academia/treino`: topo fixo, números, cards com tabela Série | Anterior | Kg | Reps | ✓, teclado próprio no celular, descanso (bipe, vibração, fim em horário absoluto), wake lock, menu do exercício, adicionar exercício com Recentes, descartar.
5. **Concluir**: janela "Salvar treino", envio, fila de pendentes com nova tentativa, "Atualizar a ficha?" / "Salvar como ficha nova?", tela final `/academia/treino/concluido`.
6. **Entradas**: "Começar" no card e na ficha, "Iniciar treino vazio", ação rápida "Iniciar treino" (`/academia?iniciar=1` abre "Escolher ficha"), faixa "Treino em andamento" (celular acima da barra, PC no rodapé da barra lateral).
7. **Verificação**: testes, build, varredura de travessões, ledger, HANDOFF.
