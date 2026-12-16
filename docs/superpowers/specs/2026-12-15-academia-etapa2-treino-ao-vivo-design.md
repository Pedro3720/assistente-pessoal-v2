# Academia, Etapa 2 (Onda 36): treino ao vivo

Data: 15/12/2026 · Branch: `onda35-academia` (mesmo branch das 3 etapas) · Depende da Etapa 1.

## Decisões (lote de 15/12/2026, todas na recomendação, salvo onde indicado)

| # | Decisão | Descartado |
|---|---|---|
| 1 | Treino em andamento guardado **no aparelho** (`localStorage`) a cada toque e enviado ao Supabase ao concluir, com nova tentativa automática | Gravar cada série no banco com fila (mais lento com sinal ruim) e banco completo offline (exagero) |
| 2 | Uso pelo navegador (não pelo app Capacitor) | |
| 3 | Descanso: **um tempo padrão único**, começa em **90 s**, ajustável na hora com −15/+15 e nos ajustes | Tempo por exercício na ficha |
| 4 | Descanso começa automaticamente ao marcar ✓ | Iniciar à mão |
| 5 | Aviso do fim: vibração + bipe com o app aberto e **tela sempre acesa** durante o treino (Wake Lock) | Push com o celular bloqueado (atrasa e complica) |
| 6 | Série já preenchida com a **última vez**, mostrada também em cinza; ✓ com um toque. Primeiro treino do exercício usa a ficha | Campo vazio; valores da ficha |
| 7 | "Anterior" vem da última vez do exercício **em qualquer treino**, série por série na mesma posição | Só da mesma ficha |
| 8 | ✓ com campo vazio usa o valor mostrado em cinza; sem nenhum, pede para preencher | Sempre digitar |
| 9 | Teclado numérico próprio no celular (0-9, ponto, apagar, + e −, → próximo, ✓ confirmar); PC usa teclado normal | Teclado do celular |
| 10 | + e − mudam 1 kg na carga e 1 nas reps | 2,5 kg ou 0,5 kg |
| 11 | Durante o treino: adicionar, remover e trocar exercício; adicionar e remover série; mover exercício para cima ou para baixo; nota no exercício | Só séries |
| 12 | Um treino por vez, no aparelho onde começou; iniciar outro pergunta se descarta o atual | |
| 13 | Treino livre (sem ficha), nome "Treino livre"; ao salvar oferece "Salvar como ficha nova?" | |
| 14 | Ao concluir, se mudou algo, "Atualizar a ficha?": atualiza **estrutura e cargas/reps feitas** | Só estrutura |
| 15 | Tela "Salvar treino": título (nome da ficha), "Como foi o treino?", data e hora de início editáveis, duração, volume, séries e recordes. Sem foto, academia, visibilidade | Com foto |
| 16 | Séries não marcadas são ignoradas, com aviso "N séries não marcadas não serão salvas" | Bloquear |
| 17 | Faixa "Treino em andamento" acima da barra no celular e no rodapé da barra lateral no PC | Só celular |
| 18 | Recordes: **maior carga** e **mais reps por carga**; selo 🏆 na série ao marcar ✓, aviso no topo e lista no fim | 1RM e volume por série |
| 19 | Primeira vez fazendo um exercício não conta como recorde | |
| 20 | Anotações: nota fixa do exercício na ficha (aparece no treino), nota do exercício no treino, nota geral do treino | |
| 21 | Tela final "Bom trabalho! Esse é o seu Nº treino" com os recordes batidos | |
| 22 | Grupo "Recentes" no topo da biblioteca (exercícios dos últimos treinos) | |

O selo de recorde e a tela final eram da Etapa 3 na conversa, mas fazem parte do fluxo do treino ao vivo e
entram aqui. A Etapa 3 fica com histórico, edição de treinos passados e página do exercício.

## Fluxo

1. **Iniciar**: botão "Começar" no card da ficha e na tela da ficha; "Iniciar treino vazio" em `/academia`;
   botão + do celular, ação "Iniciar treino" que leva a `/academia?iniciar=1` e abre a janela "Escolher
   ficha" (lista de fichas + Treino livre). Se já houver treino em andamento, pergunta "Descartar o treino em
   andamento?" ou leva para ele.
2. O cliente monta o treino a partir da ficha (exercícios, notas fixas, séries com os valores da última vez
   ou da ficha), grava no `localStorage` e navega para `/academia/treino`.
3. **Tela do treino** (`/academia/treino`):
   - Topo fixo: "Recolher" (volta para onde estava; a faixa flutuante aparece), nome do treino, relógio do
     treino (mm:ss / h:mm:ss), botão de ajuste do descanso e **Concluir**.
   - Faixa de números: Duração, Volume (kg, só séries marcadas de carga × reps), Séries marcadas.
   - Por exercício: nome (toque abre a página do exercício na Etapa 3), nota fixa da ficha (em destaque
     discreto), campo "Nota deste treino", menu ⋯ (Trocar, Mover para cima, Mover para baixo, Remover), tabela
     **Série | Anterior | Kg | Reps | ✓** (só reps: Série | Anterior | Reps | ✓). Linha marcada fica verde;
     recorde mostra 🏆. "+ Adicionar série".
   - Embaixo: "+ Adicionar exercício" (biblioteca em seleção múltipla, com Recentes), "Descartar treino".
   - **Teclado próprio** (celular): ao tocar num campo abre preso embaixo; → vai para o próximo campo (kg →
     reps → kg da próxima série); ✓ marca a série e fecha.
   - **Descanso**: barra fixa embaixo (acima do teclado quando aberto) com −15, tempo restante, +15, Pular e
     linha de progresso. Ao zerar: vibra (`navigator.vibrate`) e toca um bipe curto (Web Audio), e a barra
     some. O fim é guardado como horário absoluto, então sobrevive a recarregar a página.
   - **Tela acesa**: `navigator.wakeLock.request("screen")` enquanto a tela do treino estiver visível,
     renovado ao voltar para a aba.
4. **Concluir**: abre "Salvar treino" (`GlassSheet`): título, "Como foi o treino?", início (data e hora),
   resumo e aviso das séries não marcadas. Botões Salvar e Voltar ao treino. Sem nenhuma série marcada, não
   salva ("Marque pelo menos uma série").
5. Salvar envia `gym_save_workout` com um `client_id` (uuid gerado no início). Se falhar, o treino vai para a
   fila `pendentes` no `localStorage`, a tela final aparece com o aviso "Vai ser enviado quando a internet
   voltar" e o app tenta de novo ao abrir a Academia e no evento `online`. O `client_id` único impede
   duplicar se a primeira tentativa chegou ao banco.
6. Depois de salvo: se a estrutura ou os valores diferem da ficha, pergunta "Atualizar a ficha com este
   treino?"; se for treino livre, "Salvar como ficha nova?" (pede o nome). Em seguida a tela final.
7. **Tela final** (`/academia/treino/concluido?id=`): "Bom trabalho!", "Esse é o seu Nº treino", duração,
   volume, séries e os recordes batidos. Botão "Concluir" volta para `/academia`.

## Dados (migração `20260701000028_gym_workouts.sql`)

- `gym_settings`: `user_id` (pk), `rest_seconds int default 90 check 15..900`, `updated_at`. `own_rows`.
- `gym_workouts`: `id`, `user_id`, `client_id uuid unique`, `routine_id` (set null), `title`, `notes`,
  `started_at timestamptz`, `ended_at timestamptz`, `created_at`, `unique (id, user_id)`.
- `gym_workout_exercises`: `id`, `user_id`, `workout_id` (FK composta, cascade), `exercise_id` (restrict),
  `position`, `notes`.
- `gym_workout_sets`: `id`, `user_id`, `workout_exercise_id` (FK composta, cascade), `position`,
  `weight_kg numeric(6,2) null`, `reps int not null check >= 0`.
- Função `gym_save_workout(p jsonb) returns bigint`, `security invoker`, transação única, idempotente pelo
  `client_id` (devolve o id existente).
- O arquivamento de exercício (Etapa 1) passa a considerar também `gym_workout_exercises`.
- Recordes **não são gravados**: são calculados a partir das séries salvas (assim editar ou excluir um treino
  na Etapa 3 recalcula sozinho).

## Regras puras (`src/lib/gym/`)

- `workout-state.ts`: criar treino a partir da ficha ou vazio; adicionar/remover/trocar/mover exercício;
  adicionar/remover/editar/marcar série; resumo (volume, séries); diferença com a ficha; payload de envio.
- `previous.ts`: "Anterior" por exercício e posição; valor sugerido (anterior, senão ficha).
- `records.ts`: dado o histórico de séries de um exercício (em ordem) e uma série nova, diz se é recorde de
  carga (carga maior que todas as anteriores) e/ou de reps (reps maiores que todas as anteriores com carga
  igual ou maior; para só reps, reps maiores que todas). Sem histórico, não há recorde. Séries anteriores do
  mesmo treino contam como histórico.
- `rest-timer.ts`: fim do descanso, tempo restante, +15/−15 (mínimo 0), formatação.
- `keypad.ts`: aplicar tecla ao texto do campo (números, ponto único, apagar, + e −, limites).
- `storage.ts`: ler/gravar treino ativo e fila de pendentes por usuário (chave com o id do usuário), com
  versão do formato.

## Dados que a tela do treino precisa (lidos no servidor e guardados com o treino)
- Exercícios disponíveis (base + meus, não arquivados) para adicionar.
- Para cada exercício já feito: as séries da última vez (anterior) e o histórico resumido para recordes
  (melhor carga e, por carga, o máximo de reps). Lido de `gym_workout_sets` numa consulta.
- `rest_seconds`.
Isso é copiado para o treino ativo no início, então adicionar um exercício sem internet ainda mostra o
anterior e calcula recorde. Abrir o app sem internet nenhuma não está no escopo (o Zênite não funciona
offline como um todo); a garantia é não perder o treino se a internet cair depois de começar.

## Faixa "Treino em andamento"
- Componente cliente no layout do app, lê o treino ativo do `localStorage` (e escuta `storage`), mostra
  "Treino em andamento · nome · 12:34" e leva para `/academia/treino`. Não aparece na própria tela do treino.
  Celular: acima da barra de baixo. PC: no rodapé da barra lateral (ícone quando recolhida).

## Testes
- `scripts/academia-treino.test.mjs`: montar treino da ficha com anterior; ✓ com valor em cinza; volume e
  séries; recordes (carga, reps por carga, só reps, primeira vez sem recorde, séries do mesmo treino);
  descanso (+15/−15, mínimo 0, restante); teclado (ponto único, apagar, +/− com limite 0); diferença com a
  ficha; payload de envio ignora séries não marcadas.
- Navegador: iniciar pela ficha, marcar séries, descanso, recolher e voltar pela faixa, recarregar no meio
  (treino continua), concluir, atualizar ficha, treino livre salvo como ficha. O bipe, a vibração e a tela
  acesa só dão para confirmar no celular do Pedro (pendência dele).
