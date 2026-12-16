# Academia, Etapa 3 (Onda 37): histórico, edição de treinos e página do exercício

Data: 15/12/2026 · Branch: `onda35-academia` · Depende das Etapas 1 e 2.

## Decisões (lote de 15/12/2026)

| # | Decisão | Descartado |
|---|---|---|
| 1 | Histórico agrupado por mês; cada treino com nome, data, duração, volume, séries e 🏆 | |
| 2 | Abrir um treino mostra as séries; dá para **editar e excluir** treinos passados | Só ver |
| 3 | Editar ou excluir recalcula os recordes (sai de graça: recordes são calculados, não gravados) | |
| 4 | Página do exercício: recordes atuais (maior carga, melhor reps por carga) e as últimas vezes que foi feito, sem gráfico | Gráficos (ficam para depois) |
| 5 | Não importar histórico do Hevy | Importar CSV (o Pedro preferiu não) |

## Telas

### `/academia/historico`
- `PageHero` "Histórico" com linha de estado ("12 treinos em dezembro").
- `StatStrip`: Treinos no mês, Volume no mês, Recordes no mês.
- Lista por mês (título "dezembro de 2026"), cada treino um `GlassCard` clicável: nome, dia da semana e data,
  duração, volume, séries, 🏆 N, e os exercícios resumidos ("4 × Supino Inclinado (Halter), 3 × Crucifixo").
- Paginação simples: 20 treinos por vez, botão "Carregar mais".
- Atalho para o histórico no topo de `/academia` (pílula "Histórico").

### `/academia/historico/[id]`
- Nome, data e hora, duração, volume, séries, recordes, nota do treino.
- Por exercício: nome (leva à página do exercício), nota, tabela Série | Kg | Reps com 🏆 nas séries que
  foram recorde no momento em que foram feitas.
- Ações: **Editar** (janela de vidro: título, nota, data e hora de início, duração em minutos, e as séries de
  cada exercício com kg e reps editáveis, remover série) e **Excluir** (confirmação). Salvar usa uma função
  `gym_update_workout(p jsonb)` (`security invoker`) que substitui exercícios e séries em transação.

### `/academia/exercicios/[id]`
- Nome, grupo, secundários, equipamento, tipo e nota "Personalizado"/"Arquivado".
- Recordes atuais: Maior carga (kg × reps, data) e, para carga × reps, "Melhores reps por carga" (as 5
  cargas mais altas já feitas com o máximo de reps em cada). Para só reps: Mais repetições.
- "Últimas vezes": os 10 treinos mais recentes com o exercício (data, nome do treino, séries "18 × 15, 24 ×
  12").
- O nome do exercício no treino ao vivo, na ficha e no histórico leva para cá.

## Dados
- Sem migração nova além da função `gym_update_workout`, que entra numa migração `20260701000029_gym_edit.sql`.
- Leituras em `src/lib/data/gym.ts`: lista paginada de treinos com agregados, treino completo, histórico do
  exercício.
- `records.ts` (Etapa 2) ganha `markRecords(sessions)` que percorre todas as séries do exercício em ordem
  cronológica e marca quais foram recorde quando feitas, e `currentBests(sets)`.

## Testes
- `scripts/academia-historico.test.mjs`: marcação de recordes em ordem cronológica (inclusive depois de
  apagar um treino do meio), melhores reps por carga (top 5 por carga), agrupamento por mês, resumo do card.
- Navegador: histórico com os treinos de teste, abrir, editar uma carga (recorde recalcula), excluir, página
  do exercício.
