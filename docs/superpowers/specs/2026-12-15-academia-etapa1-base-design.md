# Academia, Etapa 1 (Onda 35): base com fichas, pastas e biblioteca

Data: 15/12/2026 · Branch: `onda35-academia` · Etapas seguintes: `2026-12-15-academia-etapa2-treino-ao-vivo-design.md`
e `2026-12-15-academia-etapa3-historico-design.md`.

## Por que existe

O Pedro usa o app Hevy na academia, mas a conta grátis limita a 4 fichas (rotinas) e 7 exercícios
personalizados. A ideia é ter no Zênite uma área **Academia** com a estrutura do Hevy, sem limites, no
visual imersivo do Zênite. A engenharia reversa do Hevy 3.5.0 (APK do celular do Pedro + 82 prints de uma
sessão real) está em `D:\Projetos\Zenite\hevy-analise\observacoes.md` e serve só como referência de
comportamento: nada de código, imagens ou lista de exercícios do Hevy entra no Zênite.

## Decisões (brainstorming de 15/12/2026, uma a uma, depois um lote final)

| # | Decisão | Alternativas descartadas e porquê |
|---|---|---|
| 1 | Foco no celular durante o treino; montar fichas com calma também no PC | Só montar fichas (não resolve o uso na academia) |
| 2 | Funções: fichas, pastas, biblioteca, treino ao vivo, histórico, recordes, anotações | Tipos de série, superséries, gráficos, estatísticas, medidas e ligação com Calendário/Dashboard ficam para depois (estrutura já preparada) |
| 3 | Biblioteca em texto, em português, escrita por nós; imagens numa etapa futura | Base aberta com fotos (nomes traduzidos a revisar, dobra o trabalho agora) |
| 4 | Sem rede social | Pedido do Pedro |
| 5 | Etapas: 1 Base, 2 Treino ao vivo, 3 Histórico | Uma onda única (grande demais para revisar) |
| 6 | Celular: Academia dentro do "Mais", ação "Iniciar treino" no botão +, faixa flutuante de treino em andamento (Etapa 2) | Aba fixa no lugar da Agenda ou de Finanças (tiraria algo de uso diário) |
| 7 | PC: item "Academia" na barra lateral **depois de Finanças** | Depois de Tarefas (o Pedro preferiu Finanças) |
| 8 | Lista base fixa, igual para todos; exercícios do usuário livres; "Duplicar e editar" para ajustar um base | Cópia por usuário (novidades da lista base não chegariam) |
| 9 | Grupos musculares (15): Peito, Dorsais, Trapézio, Lombar, Ombros, Bíceps, Tríceps, Antebraços, Abdômen, Quadríceps, Posteriores de coxa, Glúteos, Panturrilhas, Adutores, Abdutores | Lista do Hevy (junta perna demais) |
| 10 | Equipamentos (9): Barra, Halter, Máquina, Polia, Smith, Anilha, Kettlebell, Peso do corpo, Outro | Elástico saiu a pedido do Pedro |
| 11 | Tipos de exercício: carga × reps e só reps (peso do corpo) | Tempo, cardio e carga extra/assistência ficam para depois |
| 12 | Ficha editada em modo de edição com **Salvar**; sair com mudanças pergunta "Descartar alterações?" | Salvamento automático (toque sem querer muda a ficha) |
| 13 | Unidade só kg, carga aceita 0,5 | Libras (sem uso) |
| 14 | Engenharia reversa por USB feita; não precisa analisar mais o Hevy | |
| 15 | Execução noturna autorizada: prévia não bloqueia o código, lista base gravada sem revisão prévia, migração aplicada; **sem merge e sem push** até o OK do Pedro | |

## Telas

### `/academia` (tela principal)
- `PageHero` "Academia" com linha de estado ("4 fichas em 2 pastas") e ações: **Nova pasta** (vidro), Fundo,
  **Nova ficha** (sólida).
- `StatStrip` com 3 cartões: Fichas, Pastas, Meus exercícios (este leva a `/academia/exercicios`).
- Atalho "Biblioteca de exercícios" (vidro) no topo.
- Pastas como `GlassCard` recolhível (seta), título com contagem "(3)", menu ⋯ com Renomear e Excluir. A
  pasta guarda aberta/fechada no `localStorage`. "Sem pasta" por último, só aparece se tiver ficha.
- Card da ficha: nome, exercícios resumidos numa linha ("Supino Inclinado (Halter), Crucifixo (Máquina),
  ..."), número de exercícios, menu ⋯ com **Editar, Duplicar, Mover para pasta, Excluir** (confirmação de
  vidro). Tocar no card abre a ficha. O botão "Começar" aparece a partir da Etapa 2.
- Arrastar para reordenar fichas dentro da pasta e para reordenar pastas (`@dnd-kit`, como em Tarefas).
  Mover entre pastas é pelo menu "Mover para pasta" (arrastar entre listas fica de fora: complexo e pouco
  usado).
- Estado vazio: `GlassEmpty` "Nenhuma ficha ainda." com **Nova ficha**.

### `/academia/fichas/[id]` e `/academia/fichas/nova`
- Modo **ver**: nome, anotação, pasta, cada exercício com nome, nota fixa e tabela Série | Kg | Reps (só
  leitura). Ações: **Editar**, Duplicar, Excluir.
- Modo **editar** (também em "nova"): campos nome (obrigatório), anotação (opcional), pasta (`SelectMenu`).
  Por exercício: alça de arrastar, nome, campo "Nota do exercício" (aparece em todo treino), menu ⋯ (Trocar
  exercício, Remover), tabela Série | Kg | Reps com campos editáveis, botão de tirar série (lixeira) e
  "+ Adicionar série" (copia os valores da série anterior). "+ Adicionar exercício" abre a biblioteca em
  seleção múltipla. Barra fixa embaixo com **Cancelar** e **Salvar** (`HERO_GLASS`/`HERO_SOLID`). Sair com
  mudanças usa `useConfirm` ("Descartar alterações?"). Uma ficha pode ficar sem exercícios.
- Coluna central `max-w-3xl` no PC.

### `/academia/exercicios` (biblioteca)
- `PageHero` "Exercícios" com **Novo exercício**.
- `SearchField` (busca sem acento e sem diferença de maiúscula, por palavras em qualquer ordem).
- Dois filtros em pílula que abrem um `GlassSheet` de opções: Grupo muscular e Equipamento, com
  "Limpar filtros" e "Mostrar N resultados".
- Lista: **Meus exercícios** (selo "Personalizado") e depois **Todos**, cada grupo em ordem alfabética
  (`localeCompare` pt-BR). Linha: nome, grupo principal e equipamento. Tocar abre detalhes: grupo,
  secundários, equipamento, tipo; para os meus: Editar e Excluir; para os da base: **Duplicar e editar**.
- O mesmo componente abre como seletor (`GlassSheet` grande) quando a ficha adiciona exercícios: caixas de
  marcar e botão "Adicionar N exercícios"; no modo "Trocar exercício" é seleção única.
- Formulário do exercício (janela de vidro): nome (obrigatório, até 80), equipamento, grupo principal,
  secundários (várias pílulas), tipo (carga × reps / só reps).
- Excluir um exercício meu: se estiver em alguma ficha (ou, depois, num treino), ele é **arquivado** (some da
  biblioteca e do seletor, continua aparecendo onde já está); senão é apagado.

### Navegação
- `sidebar.tsx`: item `{ href: "/academia", label: "Academia", icon: Dumbbell }` logo depois de Finanças.
- `more-sheet.tsx`: item "Academia" (primeiro da lista); `bottom-nav.tsx`: `/academia` em `MORE_ROUTES`.
- O botão + (`quick-actions.tsx`) ganha "Iniciar treino" na Etapa 2.

## Dados (migração `20260701000027_gym.sql`)

Todas com RLS. Tabelas filhas têm `user_id` e chave composta `(id, user_id)` no pai, como em `bills`, para
uma linha nunca apontar para o pai de outro usuário.

- `gym_exercises`: `id`, `user_id uuid null` (null = lista base), `name text`, `equipment text` (check com os
  9 valores em inglês: `barbell, dumbbell, machine, cable, smith, plate, kettlebell, bodyweight, other`),
  `primary_muscle text` (check com os 15: `chest, lats, traps, lower_back, shoulders, biceps, triceps,
  forearms, abs, quads, hamstrings, glutes, calves, adductors, abductors`), `secondary_muscles text[]`,
  `kind text` (`weight_reps` | `reps`), `archived boolean default false`, `created_at`, `updated_at`.
  Políticas: ler `user_id is null or user_id = auth.uid()`; inserir/alterar/apagar só `user_id = auth.uid()`.
  Índice único em `lower(name)` para a base.
- `gym_folders`: `id`, `user_id`, `name`, `position`, timestamps. `own_rows`.
- `gym_routines`: `id`, `user_id`, `folder_id` (on delete set null: excluir pasta leva as fichas para "Sem
  pasta"), `name`, `notes`, `position`, timestamps, `unique (id, user_id)`. `own_rows`.
- `gym_routine_exercises`: `id`, `user_id`, `routine_id` (FK composta, cascade), `exercise_id` (FK simples
  para `gym_exercises`, restrict), `position`, `notes`. Política com check de que o exercício é da base ou do
  usuário.
- `gym_routine_sets`: `id`, `user_id`, `routine_exercise_id` (FK composta, cascade), `position`,
  `weight_kg numeric(6,2) null check >= 0`, `reps int null check >= 0`.
- Função `gym_save_routine(p jsonb) returns bigint`, `security invoker` (o RLS vale), que numa transação
  cria ou atualiza a ficha e substitui exercícios e séries. Duplicar usa a mesma função com o conteúdo
  copiado e o nome "<nome> (cópia)".
- Seed: ~150 exercícios base (`insert ... on conflict do nothing` pelo índice do nome), cobrindo os 15
  grupos e os 9 equipamentos, com nomes usados nas academias brasileiras e o equipamento entre parênteses.

## Código

- `src/types/gym.ts` (tipos), `src/lib/gym/constants.ts` (rótulos pt-BR de grupos, equipamentos e tipos),
  `src/lib/gym/search.ts` (normalizar e filtrar), `src/lib/gym/routine.ts` (resumo do card, ordenação,
  agrupamento por pasta, cópia para duplicar, detecção de mudança para o "Descartar?").
- `src/lib/validation/gym.ts` (Zod), `src/lib/data/gym.ts` (leituras), `src/lib/actions/gym.ts` (pastas,
  fichas via rpc, exercícios, arquivar).
- `src/app/(app)/academia/page.tsx`, `fichas/[id]/page.tsx`, `fichas/nova/page.tsx`,
  `exercicios/page.tsx`; componentes em `src/components/gym/`.
- Erro de tabela ausente: `GlassError` com o nome da migração, como nas outras áreas.

## Erros e bordas
- Nome vazio não salva (ficha, pasta, exercício). Carga e reps vazias são aceitas.
- Salvar falhou (sem internet, erro do banco): toast de erro e a edição continua aberta.
- Ficha de outro usuário ou inexistente: `notFound()`.
- Exercício arquivado continua com o nome na ficha e ganha o selo "Arquivado".

## Testes
- `scripts/academia-base.test.mjs`: busca sem acento e por palavras; ordem meus/todos; filtro por grupo e
  equipamento; resumo do card (corta em 3 nomes + "..."); duplicar (copia exercícios e séries, nome com
  "(cópia)"); detecção de mudança; agrupamento por pasta com "Sem pasta" por último.
- Build + conferência no navegador (PC e 390px) com itens "TESTE", apagados no fim.
- Varredura de travessão em `src`.
