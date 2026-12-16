# Academia Etapa 1 (base) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (execução inline nesta sessão, noite de 15 para 16/12/2026). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Área Academia com fichas, pastas e biblioteca de exercícios (base fixa + do usuário), no padrão imersivo.

**Architecture:** Migração 0027 com 5 tabelas, RLS e duas funções (`gym_save_routine`, seed). Server Components leem
em `src/lib/data/gym.ts`; Server Actions mutam em `src/lib/actions/gym.ts` com Zod; regras puras em `src/lib/gym/*`
testadas com `node --test`; telas cliente em `src/components/gym/*` com os componentes de `@/components/immersive`.

**Tech Stack:** Next 16 App Router, React 19, Supabase (supabase-js + rpc), Zod 3, Tailwind v4, @dnd-kit, lucide-react, sonner.

## Global Constraints
- Spec: `docs/superpowers/specs/2026-12-15-academia-etapa1-base-design.md`.
- Nunca usar travessão (— ou –) em texto visível; varredura `rg "—|–" src` antes de fechar.
- Sessão por `requireUser()` nas actions e `createClient()` nas leituras; nada de `supabase.auth.getUser()` direto (teste `desempenho.test.mjs`).
- Sem `router.refresh()` depois de action; `revalidatePath("/academia")` e subrotas.
- Janelas com `GlassSheet` + `SheetFooter`; confirmação com `useConfirm`.
- Commits com `git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit` e a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Ledger `.superpowers/sdd/progress.md` atualizado ao fechar cada task.
- Equipamentos (9): barbell Barra, dumbbell Halter, machine Máquina, cable Polia, smith Smith, plate Anilha, kettlebell Kettlebell, bodyweight Peso do corpo, other Outro.
- Grupos (15): chest Peito, lats Dorsais, traps Trapézio, lower_back Lombar, shoulders Ombros, biceps Bíceps, triceps Tríceps, forearms Antebraços, abs Abdômen, quads Quadríceps, hamstrings Posteriores de coxa, glutes Glúteos, calves Panturrilhas, adductors Adutores, abductors Abdutores.

---

### Task 1: Migração 0027 (tabelas, RLS, função de salvar ficha, lista base)

**Files:**
- Create: `supabase/migrations/20260701000027_gym.sql`

**Interfaces:**
- Produces: tabelas `gym_exercises`, `gym_folders`, `gym_routines`, `gym_routine_exercises`, `gym_routine_sets`;
  função `gym_save_routine(p jsonb) returns bigint` com `p = { id?: number, name, notes, folder_id, exercises:
  [{ exercise_id, notes, sets: [{ weight_kg, reps }] }] }` (ordem do array = `position`).

- [ ] Escrever o SQL conforme a seção Dados do spec (checks de equipamento, grupo e tipo; `unique (id, user_id)`
  nos pais; FKs compostas nas filhas; políticas; trigger `set_updated_at`; índices por `user_id`).
- [ ] Função `gym_save_routine`: `security invoker`, `set search_path = public`; se `id` vier, `update` (nome,
  notas, pasta) e `delete` dos exercícios (cascade nas séries); senão `insert` com `position` = mínimo atual − 1.
  Depois insere exercícios e séries na ordem. Retorna o id. Erro se a ficha não for do usuário (update sem linha).
- [ ] Seed de ~150 exercícios (`user_id null`) com `on conflict do nothing`.
- [ ] `supabase migration list --remote`, depois `supabase db push --remote` (autorizado no spec, decisão 15).
- [ ] Conferir pela CLI/conector: contagem da base, políticas, chamada da função com um usuário (via app na Task 7).
- [ ] Commit `feat(academia): migração 0027 com fichas, pastas e exercícios`.

### Task 2: Tipos, constantes e regras puras com testes

**Files:**
- Create: `src/types/gym.ts`, `src/lib/gym/constants.ts`, `src/lib/gym/search.ts`, `src/lib/gym/routine.ts`
- Test: `scripts/academia-base.test.mjs`

**Interfaces:**
- Produces:
  - `type Equipment`, `type Muscle`, `type ExerciseKind = "weight_reps" | "reps"`.
  - `interface GymExercise { id: number; user_id: string | null; name: string; equipment: Equipment; primary_muscle: Muscle; secondary_muscles: Muscle[]; kind: ExerciseKind; archived: boolean }`.
  - `interface GymFolder { id: number; name: string; position: number }`.
  - `interface RoutineSet { weight_kg: number | null; reps: number | null }`.
  - `interface RoutineExercise { exercise_id: number; notes: string | null; sets: RoutineSet[] }`.
  - `interface GymRoutine { id: number; folder_id: number | null; name: string; notes: string | null; position: number; exercises: RoutineExercise[] }`.
  - `EQUIPMENT_LABEL: Record<Equipment, string>`, `MUSCLE_LABEL: Record<Muscle, string>`, `EQUIPMENT_ORDER`, `MUSCLE_ORDER`, `KIND_LABEL`.
  - `normalize(s: string): string` (minúsculas, sem acento, espaços simples).
  - `filterExercises(list: GymExercise[], q: { text: string; muscles: Muscle[]; equipment: Equipment[] }): GymExercise[]` (todas as palavras do texto aparecem no nome normalizado; ignora arquivados).
  - `groupExercises(list): { mine: GymExercise[]; base: GymExercise[] }` (cada grupo em `localeCompare("pt-BR")`).
  - `routineSummary(r: GymRoutine, byId: Map<number, GymExercise>, max = 3): string`.
  - `groupRoutines(routines: GymRoutine[], folders: GymFolder[]): { folder: GymFolder | null; routines: GymRoutine[] }[]` (pastas por position, "Sem pasta" por último e só se tiver ficha).
  - `duplicateRoutine(r: GymRoutine): Omit<GymRoutine, "id" | "position">` (nome + " (cópia)", cópia profunda).
  - `routineChanged(a: RoutineDraft, b: RoutineDraft): boolean` com `RoutineDraft = { name: string; notes: string; folder_id: number | null; exercises: RoutineExercise[] }` (compara após aparar texto).

- [ ] Escrever `scripts/academia-base.test.mjs` com os casos do spec (busca "supino incl" e "INCLINADO supino" acham
  "Supino Inclinado (Halter)"; "agachamento" acha "Agachamento Livre (Barra)" com acento ignorado; filtros por grupo e
  equipamento; meus antes de base; resumo corta em 3 com "..."; agrupamento; duplicar não compartilha arrays;
  routineChanged false para espaços extras e true para série nova).
- [ ] `npm test` falha (módulos ausentes).
- [ ] Implementar os módulos.
- [ ] `npm test` passa (todos os testes do projeto).
- [ ] Commit `feat(academia): tipos e regras da biblioteca e das fichas`.

### Task 3: Validação, leituras e ações

**Files:**
- Create: `src/lib/validation/gym.ts`, `src/lib/data/gym.ts`, `src/lib/actions/gym.ts`

**Interfaces:**
- Produces:
  - Zod: `folderInput {name 1..60}`, `exerciseInput {name 1..80, equipment, primary_muscle, secondary_muscles max 6, kind}`,
    `routineInput {id?: int, name 1..80, notes ≤ 1000 nullable, folder_id nullable, exercises max 40: {exercise_id, notes ≤ 300 nullable, sets max 20: {weight_kg 0..999.5 nullable múltiplo de 0,5, reps 0..999 nullable}}}`,
    `reorderInput int[]`.
  - Data: `getGymExercises(): Promise<GymExercise[]>` (base + meus, inclusive arquivados para resolver nomes),
    `getGymHome(): Promise<{ folders: GymFolder[]; routines: GymRoutine[]; exercises: GymExercise[] }>`,
    `getRoutine(id: number): Promise<GymRoutine | null>`. Tabela ausente (42P01/PGRST205) lança `GymNotInstalled`.
  - Actions: `createFolder(raw)`, `renameFolder(id, raw)`, `deleteFolder(id)`, `reorderFolders(ids)`,
    `saveRoutine(raw): Promise<number>` (rpc), `duplicateRoutineAction(id): Promise<number>`, `deleteRoutine(id)`,
    `moveRoutine(id, folderId | null)`, `reorderRoutines(ids)`, `createExercise(raw): Promise<number>`,
    `updateExercise(id, raw)`, `deleteExercise(id): Promise<"deleted" | "archived">`.

- [ ] Escrever os três arquivos seguindo `task.ts` (padrão de erro, `revalidatePath("/academia", "layout")`).
- [ ] `npm run build` passa.
- [ ] Commit `feat(academia): leituras e ações de fichas, pastas e exercícios`.

### Task 4: Navegação e tela principal `/academia`

**Files:**
- Modify: `src/components/layout/sidebar.tsx` (item depois de Finanças), `src/components/layout/more-sheet.tsx`
  (primeiro item), `src/components/layout/bottom-nav.tsx` (`MORE_ROUTES`)
- Create: `src/app/(app)/academia/page.tsx`, `src/components/gym/gym-home.tsx`, `src/components/gym/folder-section.tsx`,
  `src/components/gym/routine-card.tsx`, `src/components/gym/folder-sheet.tsx`, `src/components/gym/move-routine-sheet.tsx`,
  `src/components/gym/gym-load-error.tsx`, `src/components/gym/row-menu.tsx`

- [ ] Página server lê `getGymHome()`; erro vira `GymLoadError` (GlassError com a migração 0027).
- [ ] `GymHome`: PageHero, StatStrip (3), botões, lista agrupada com `groupRoutines`, pastas recolhíveis
  (`localStorage` `gym-folder-collapsed`), dnd de fichas dentro da pasta e de pastas, menus ⋯.
- [ ] `npm run build`; conferência rápida no navegador.
- [ ] Commit `feat(academia): tela principal com pastas e fichas`.

### Task 5: Biblioteca de exercícios

**Files:**
- Create: `src/app/(app)/academia/exercicios/page.tsx`, `src/components/gym/exercise-library.tsx` (lista + busca +
  filtros, modo página ou seletor), `src/components/gym/exercise-filters.tsx`, `src/components/gym/exercise-form.tsx`,
  `src/components/gym/exercise-detail.tsx`, `src/components/gym/exercise-picker.tsx` (GlassSheet com a biblioteca em
  modo seletor, `multiple` ou único, callback `onPick(ids: number[])`)

- [ ] Implementar; `npm run build`; conferir criar, editar, duplicar e editar, excluir/arquivar.
- [ ] Commit `feat(academia): biblioteca de exercícios`.

### Task 6: Ficha (ver, editar, nova)

**Files:**
- Create: `src/app/(app)/academia/fichas/[id]/page.tsx`, `src/app/(app)/academia/fichas/nova/page.tsx`,
  `src/components/gym/routine-view.tsx`, `src/components/gym/routine-editor.tsx`, `src/components/gym/set-table.tsx`

- [ ] Editor com estado `RoutineDraft`, dnd de exercícios, séries, picker, barra Cancelar/Salvar, `routineChanged` para
  o "Descartar alterações?", e aviso `beforeunload` com mudanças.
- [ ] `npm run build`; conferir.
- [ ] Commit `feat(academia): ver e editar ficha`.

### Task 7: Conferência e documentação
- [ ] `npm test`, `npm run build`, `rg "—|–" src`.
- [ ] Navegador (PC e 390px): criar pasta, ficha com 3 exercícios e séries, editar, duplicar, mover, reordenar,
  exercício próprio, arquivar exercício em uso, excluir pasta com ficha. Itens "TESTE", apagados no fim.
- [ ] HANDOFF (estado atual + seção 3.45) e ledger.
- [ ] Commit `docs: Academia etapa 1 no HANDOFF`.
