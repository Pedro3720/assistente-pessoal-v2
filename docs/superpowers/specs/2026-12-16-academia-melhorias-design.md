# Academia: melhorias depois da primeira conferência (16/12/2026)

Branch `academia-melhorias`. Pedido do dono depois da análise crítica da Academia. Ele respondeu todas as
perguntas de uma vez e pediu execução direta, sem parar para aprovar spec nem prévia (item 14 A), com a
galeria dos bonequinhos entregue no fim. Mesclar e enviar só com o OK dele (item 15 A).

## Decisões (com o porquê e o que foi descartado)

| # | Decisão | Por quê | Descartado |
|---|---|---|---|
| 1 | Meta semanal padrão **5 treinos**, editável | Escolha do dono | 3 (recomendação), 4 |
| 2 | Semana começa na **segunda** | Padrão no Brasil e no `date_trunc('week')` do Postgres | domingo |
| 3 | Séries por grupo da **semana atual**, com setas para as anteriores | Mostra o que falta fazer agora | média de 4 semanas |
| 4 | **15 músculos** separados, faixa de 10 a 20 séries pintada | A referência de hipertrofia é por músculo | 8 grupos juntos |
| 5 | Músculo de apoio vale **meia série** | Conta mais usada; não zera tríceps de quem só faz supino | só o principal; série inteira |
| 6 | Calendário do mês com setas; tocar no dia abre o treino | Navegação natural | só mês atual |
| 7 | Começar sem internet: **fichas, exercícios, histórico e telas da Academia guardados no aparelho** | Academia com sinal ruim | só treino livre offline |
| 8 | Conclusão compara com a **última vez da mesma ficha** e comemora recorde com **confete e vibração** | Recompensa e contexto | sem confete |
| 9 | Bonequinho **fazendo o exercício**, pictograma de traço grosso, corpo branco translúcido, músculo principal pintado (apoio mais claro), aparelho em cinza | Pedido do dono ("realizando o exercício") | silhueta preenchida; círculo com sigla |
| 10 | Cor por **região**: Peito vermelho, Costas azul, Ombros laranja, Braços roxo, Abdômen amarelo, Pernas verde | 15 cores viram arco-íris | uma cor por músculo |
| 11 | Bonequinho pequeno nas listas e grande na página e no detalhe do exercício | Reconhecimento rápido e leitura no detalhe | só pequeno |
| 12 | Sinônimos: **lista fixa no código** | Resolve 95% sem migração nem tela nova | campo de apelido por exercício |
| 13 | Botão Fundo sai de **todas** as telas da Academia | Ruído | só da inicial |
| 14 | Teste logado na conta real com itens **"TESTE"** apagados no fim | Único jeito de testar conclusão e comparação | só olhar |

## 1. Histórico e recordes no banco

Problema: `fetchHistoryRows` pede 2000 linhas, mas o Supabase devolve no máximo 1000. Em uns 7 meses o
"Anterior" e os recordes ficam errados. Histórico, treino e página do exercício baixam todos os treinos.

Migração `20260701000031_gym_stats.sql` (só acrescenta):
- `gym_settings.weekly_goal smallint not null default 5 check (between 1 and 14)`.
- `gym_history_summary(p_before timestamptz default null)`: uma linha por exercício já feito, com
  `last_at`, `last` (séries da última vez, juntando o exercício repetido no mesmo treino) e `bests`
  (máximo de reps por carga, carga nula = 0). Substitui `fetchHistoryRows` + `buildHistory`.
- `gym_workout_records(p_workout_ids bigint[])`: recordes de cada série dos treinos pedidos, com a mesma
  regra de `records.ts` (primeira vez não conta; séries anteriores do mesmo treino contam; treinos com o
  mesmo início não contam um para o outro).
- `gym_exercise_bests(p_exercise_id)`: por carga, o máximo de reps e a data mais recente em que saiu.
- `gym_exercise_sessions(p_exercise_id, p_limit)`: as últimas vezes do exercício, com as séries.
- `gym_week_counts()`: treinos por semana (fuso de São Paulo), para a sequência.
- Todas `security invoker` (RLS vale), `stable`, só para `authenticated`.
- As funções TS (`buildHistory`, `markRecords`, `workoutRecords`) ficam: o treino ao vivo continua
  usando `checkRecord`/`addBest`, e os testes de paridade comparam SQL e TS.

## 2. Telas carregando por partes

- Histórico: primeira página com 20 treinos e "Carregar mais" por server action (cursor
  `started_at` + `id`). A faixa do mês busca só o mês atual. Recordes vêm de `gym_workout_records`.
- Treino do histórico (`/historico/[id]`): só o treino + recordes dele.
- Página do exercício: `gym_exercise_bests` + `gym_exercise_sessions(10)`.
- Treino ao vivo: `gym_history_summary`.
- Conclusão: recordes por `gym_workout_records([id])`, número do treino por contagem, e a comparação
  com o treino anterior da mesma ficha (`routine_id` igual, início anterior).

## 3. Tela Evolução (`/academia/evolucao`)

- Botão "Evolução" no topo da Academia.
- Séries da semana por músculo (15 barras na cor da região do músculo, faixa 10 a 20 pintada; o número
  fica âmbar abaixo de 10 e azul acima de 20; ajuste na implementação: barra colorida por região lê
  melhor que barra colorida por situação), setas de semana (`?semana=AAAA-MM-DD`). Só séries feitas; apoio vale 0,5.
- Calendário do mês (`?mes=AAAA-MM`): dias treinados marcados; tocar abre o treino (mais de um no dia
  abre uma lista curta).
- Sequência: semanas seguidas batendo a meta. A semana atual entra se já bateu; se ainda não bateu,
  não quebra. Meta editável na própria tela (usa a meta atual para todas as semanas).
- Regras puras em `src/lib/gym/stats.ts` com testes.

## 4. Bonequinhos

- `src/lib/gym/figure/`: posturas por movimento (~30, em ângulos de articulação), regra de nome para
  postura (palavras-chave sem acento, depois o músculo principal como reserva), e `renderFigure()` que
  devolve o SVG (texto puro, testável e usado por um componente `ExerciseFigure`).
- Corpo de perfil, olhando para a direita. Tronco e membros com lado da frente e de trás: peito e
  abdômen na frente do tronco, dorsais, lombar e trapézio atrás; bíceps na frente do braço, tríceps
  atrás; quadríceps na frente da coxa, posteriores atrás; panturrilha atrás da canela; glúteo atrás do
  quadril; ombro na articulação; antebraço inteiro; adutores no meio da coxa; abdutores no quadril.
- Aparelho pela coluna `equipment`: barra, halter, kettlebell, anilha, polia (cabo até a roldana da
  postura), máquina e Smith (estrutura da postura). Exercícios novos do usuário ganham postura pela
  mesma regra.
- Galeria de conferência em `scripts/academia/galeria-bonequinhos.mjs` (gera HTML com os 431).

## 5. Conclusão, sinônimos e Fundo

- Conclusão: bloco "Comparado com a última vez" (volume, séries, repetições, duração, com seta e cor).
  Recorde: confete leve sem dependência nova + `navigator.vibrate`. Treino livre sem ficha não compara.
- Sinônimos em `src/lib/gym/synonyms.ts`: apelido normalizado vira o nome usado na lista (voador e peck
  deck viram crucifixo máquina, leg 45 vira leg press 45, puxada alta vira puxada frontal, banco romano
  vira hiperextensão etc.). A busca acha pelo texto original ou pelo traduzido.
- `BackgroundButton` sai das telas da Academia.

## 6. Começar sem internet

- `/academia/treino` passa a receber todas as fichas e escolhe a do `?ficha=` no aparelho; assim uma
  única página guardada serve para qualquer ficha.
- `sw.js` (versão nova): navegações em `/academia` são rede primeiro e guardam a resposta (chave sem
  `?`); sem rede, devolvem a guardada e só então a `offline.html`. A tela inicial pede ao service worker
  para guardar `/academia` e `/academia/treino` (no máximo a cada 30 min). Ao sair da conta, o cache da
  Academia é apagado.
- Pedido de navegação interna (RSC) que falha cai na navegação completa do Next, que o service worker
  responde com a página guardada.

## Testes

- `npm test` com testes novos para estatísticas, sinônimos, regra de postura e o SVG.
- Funções SQL conferidas com dados fictícios em transação desfeita, comparando com o resultado das
  funções TS.
- Navegador logado (PC e 390 px): Academia, Evolução, histórico, exercício, treino TESTE completo
  até a conclusão, comparação, recorde; tudo TESTE apagado no fim.
- Offline: build de produção local, servidor desligado, abrir `/academia` e começar uma ficha.
