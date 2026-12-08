# Onda 25: Finanças repensada (design)

Data: 2026-12-07. Base: Onda 24 na `main`. Pesquisa: `2026-12-07-onda25-financas-pesquisa.md`.
Exemplo aprovado (Resumo A): `D:\Projetos\Zenite\testes-design\imersivo\financas.html`.

## 1. Objetivo

Finanças é a última área fora do padrão imersivo e a mais complexa. Esta onda muda a lógica (como o cartão
conta, como os lançamentos automáticos são revisados, como as contas a pagar funcionam) e refaz as telas no
vidro, em 4 abas. Tudo num branch só (`onda25-financas`), com merge único: Finanças não fica meio nova, meio
antiga.

## 2. Decisões do dono (07/12/2026)

| Decisão | Por quê | Descartado |
|---|---|---|
| **A tela inicial responde "quanto tenho e devo"** | É a pergunta que importa ao abrir: saldo, dívida dos cartões e o que sobra | Livre para gastar; orçamento; caixa de revisão |
| **Fatura: só a compra conta** | O gasto entra uma vez, no dia e na categoria certa; o pagamento só tira da conta e quita o cartão. Desfaz a regra da Onda 20 | Manter compra e pagamento contando; contar só o pagamento |
| **Sem orçamento** | O dono não quer limites; Finanças registra e mostra para onde foi o dinheiro | Limite por categoria; fixos e flexível; base zero |
| **Revisão com regras** | O que chega sozinho fica "para revisar"; uma correção vira regra e as próximas já vêm certas | Só regras; fila atual |
| **4 abas: Resumo, Lançamentos, Contas e cartões, Próximos** | Junta o que hoje está espalhado em 6 abas | 5 abas; manter as 6 |
| **Resumo: topo + gastos por categoria** (versão A do exemplo) | A Sobra em destaque e barras de categoria leem melhor que a rosca | Versão B (faixa de números e rosca); série mensal; próximos no Resumo |
| **Lançamentos: lista única com filtros** | Contas e cartões juntos, por dia; o extrato vira o filtro de uma conta | Lista separada por origem; como hoje |
| **Cartões: linhas e detalhe em janela** | Mais leve que a carteira com arte; o detalhe completo continua a um toque | Carteira com arte; os dois |
| **Próximos: um cadastro só** com repetição (uma vez, mensal, anual) e pago automático | Assinaturas e agendadas são a mesma coisa: algo que vai sair ou entrar numa data | Dois cadastros numa lista; como hoje |
| **Uma onda, em etapas, merge único** | Mesmo motivo da Onda 24 | Duas ondas; aba por aba |
| **Juntar as categorias repetidas** | O banco tem cada categoria padrão repetida até 7 vezes (corrida no `ensureDefaultCategories`) | Deixar como está |

## 3. Lógica e dados

### 3.1 Fatura: só a compra conta
- Os três agregados de despesa passam a excluir `is_card_payment` (além de `is_transfer`): `totals.expense`
  em `getFinanceData`, a série de `getMonthlyExpenseSeries` e os gastos por categoria do Resumo. O Dashboard
  usa `getFinanceData` e segue junto.
- O pagamento continua tirando o dinheiro da conta (saldo) e quitando a fatura (`invoice.ts` não muda).
- Sem mudança de dados. O HANDOFF registra que a regra da Onda 20 foi desfeita por decisão do dono.

### 3.2 Revisão e regras
- `transactions.reviewed boolean not null default true`. Pluggy e importação OFX gravam `false`; lançamento
  manual nasce `true`. Migração: `reviewed = false` onde `source in ('pluggy','ofx') and category_id is null`.
- Tabela nova `category_rules` (`id`, `user_id`, `pattern text`, `category_id` com `on delete cascade`,
  `created_at`; único por `user_id` + `lower(pattern)`; RLS `own_rows`).
- Aplicação: na sincronização Pluggy e na importação OFX, antes de gravar, cada lançamento sem categoria
  recebe a da regra cujo `pattern` aparece na descrição (sem acento, minúsculas). Havendo mais de uma, vale
  o `pattern` mais longo. Continua `reviewed = false`: a regra sugere, a revisão confirma.
- Na janela do lançamento para revisar, ao escolher a categoria aparece "Sempre usar esta categoria quando a
  descrição tiver:" com o texto sugerido editável (duas primeiras palavras da descrição, sem números e
  símbolos). Salvar com a opção marcada cria a regra e aplica nos outros pendentes que batem.
- "Marcar tudo como revisado" e o botão rápido "Revisado" em cada linha.
- A fila `CategorizationQueue` e `getPendingCategorization` saem: a revisão as substitui.
- Regras são listadas e excluídas na janela "Categorias e regras".

### 3.3 Contas a pagar e receber (Próximos)
- Tabela nova `bills`: `id`, `user_id`, `description`, `amount` (`>= 0`), `type` (`income`/`expense`),
  `category_id`, `bank_id`, `card_id`, `repeat` (`once`/`monthly`/`yearly`), `due_date` (data da primeira
  ocorrência; o dia e o mês dela definem as seguintes), `active`, `created_at`, `updated_at`. RLS `own_rows`.
- Tabela nova `bill_payments`: `id`, `user_id`, `bill_id` (`on delete cascade`), `period` (data da
  ocorrência), `transaction_id` (`on delete set null`, pode ser nulo quando marcado na mão sem lançamento),
  `auto boolean` (ligado sozinho), único por `bill_id` + `period`. RLS `own_rows`.
- Ocorrências do mês visto (função pura em `src/lib/finance/bills.ts`): `once` com `due_date` no mês;
  `monthly` ativas com início até o mês, no dia de `due_date` (dia 31 vira o último dia do mês); `yearly` no
  mês de `due_date`. Estado: pago/recebido (existe `bill_payment`), atrasado (data antes de hoje), vence logo
  (até 3 dias), a vencer.
- As faturas dos cartões entram na lista calculadas (`cycle_due`, `fatura_mes`, paga ou não), sem cadastro.
- **Pago automático:** depois de gravar lançamentos (Pluggy, OFX ou manual), cada ocorrência em aberto de
  até 7 dias de distância procura lançamentos do mesmo tipo, com valor até 10% diferente e com pelo menos
  uma palavra de 3+ letras da descrição da conta (sem acento). Um candidato só: liga (`auto = true`). Mais
  de um: não liga, e o "Paguei" mostra os candidatos.
- "Paguei" / "Recebi": escolhe um lançamento candidato, lança agora (cria o lançamento e liga) ou marca sem
  lançamento. Desfazer remove o `bill_payment`.
- "Encontrados no histórico": a detecção de hoje (`getSubscriptions().candidates`), sem os que já batem com
  uma conta cadastrada. "Adicionar" cria uma conta mensal.
- **Migração de dados:** cada `subscription` vira `bill` mensal (`due_date` = dia de cobrança no mês atual,
  `active` mantido); cada `planned_item` vira `bill` `once` e, se tinha `transaction_id`, ganha o
  `bill_payment`. As tabelas `subscriptions` e `planned_items` ficam no banco, sem uso, para uma limpeza
  futura.

### 3.4 Categorias
- Migração junta as repetidas: por `user_id` + `kind` + nome sem acento e minúsculo, fica o menor `id`;
  `transactions`, `subscriptions`, `planned_items`, `bills` e `category_rules` passam a apontar para ele; as
  outras são apagadas. Depois, índice único nessa chave.
- `ensureDefaultCategories` passa a inserir com `upsert` ignorando duplicadas (o índice impede a corrida).
- Sem orçamento: o limite mensal some da janela de categoria e da legenda. A coluna `monthly_limit` fica no
  banco, sem uso.

### 3.5 Números do Resumo
- **Tenho:** soma dos saldos das contas (hoje).
- **Devo:** soma de `utilizado_total` dos cartões (fatura atual, compras novas e parcelas futuras), com
  "fatura atual R$ X" (soma das faturas em aberto do ciclo) embaixo.
- **Sobra:** Tenho menos Devo, em destaque; vermelho quando negativa. Os três são sempre de hoje.
- **Mês visto:** Entrou (receitas sem transferência), Saiu (despesas sem transferência e sem pagamento de
  fatura) e Resultado, com duas barras comparando.

## 4. Telas

Peças de `src/components/immersive/` (PageHero, PillTabs, GlassCard, ListRow, StatStrip, DateTile,
SearchField, GlassSheet, SheetFooter, useConfirm). Visual de referência: o exemplo aprovado, versão A.

- **Topo:** "Finanças", navegação do mês (meses futuros continuam permitidos), ações Categorias e regras
  (no celular, dentro de "⋯"), Importar e **Novo lançamento** (pílula branca).
- **Abas** (`?aba=`): `resumo`, `lancamentos` (com "(N para revisar)"), `contas`, `proximos`. Valores antigos
  redirecionam: `visao` → `resumo`, `transacoes` → `lancamentos`, `cartoes` → `contas`, `agendadas` e
  `recorrentes` → `proximos`. `?new=1` (ação rápida "Nova transação") abre o Novo lançamento.
- **Resumo:** card da Sobra (número grande, Tenho e Devo embaixo); card do mês (Entrou, Saiu, Resultado e as
  barras, com a nota de que fatura e transferência não entram em Saiu); card Gastos por categoria em barras
  (ícone, nome, porcentagem, barra relativa à maior, valor). Lado a lado no PC, empilhado no celular.
- **Lançamentos:** busca, pílulas Todos / Para revisar (N), seletores de conta ou cartão e de categoria
  (inclui "Sem categoria"). Lista por dia com o total do dia; com uma conta filtrada, o saldo do fim do dia.
  Linha: ícone da categoria, descrição, categoria e origem (parcela x/y), valor (verde se entrada).
  Transferência e pagamento de fatura com ícone e texto próprios. Pendentes: ponto azul, etiqueta da categoria
  sugerida ("regra: ...") e botão "Revisado". `?conta=` abre já filtrado.
- **Janela do lançamento:** valor, descrição, data, origem, "chegou pelo Open Finance", categoria e a opção
  de regra; rodapé Excluir, Cancelar, Salvar (ou "Salvar e marcar revisado"). Parcelado e transferência
  mantêm as ações de hoje (renomear grupo, excluir grupo).
- **Novo lançamento:** uma janela com tipo em pílulas (Despesa, Receita, Transferência, Compra no cartão);
  os campos mudam pelo tipo; compra no cartão com parcelas e a fatura em que cai.
- **Contas e cartões:** card Contas (logo, nome, "Automática" e última sincronização, saldo; total no topo;
  Nova conta, Conectar banco). Card Cartões (logo, nome, fatura atual ou "fatura paga", vencimento, barra de
  limite com o disponível; Novo cartão). Janela da conta: saldo, origem, Ver lançamentos, Sincronizar ou
  Importar, Editar, Excluir. Janela grande do cartão: fatura (fechamento, vencimento, aberta ou paga, Pagar
  fatura), compras da fatura, parcelas em aberto, próximas faturas, Editar cartão. As conexões Open Finance
  ficam na janela "Conectar banco".
- **Próximos:** faixa A pagar, A receber, Saldo previsto (saldo de hoje + a receber - a pagar, em aberto no
  mês). Lista por data (DateTile, ícone, nome, estado, botão Paguei/Recebi, repetição e origem, valor).
  Nova conta (pagar ou receber, valor, vencimento, repetição, categoria, paga com). Encontrados no histórico.
- **Janelas:** todas de Finanças passam ao `GlassSheet` e as confirmações ao `useConfirm`. `ui/select-menu`
  e `ui/icon-picker` vão para o vidro. `ui/modal.tsx` é removido se ninguém mais usar.

## 5. O que sai
`card-wallet`, `card-art`, `cards-card`, `accounts-card`, `category-donut*`, `category-legend`,
`monthly-expense-chart`, `subscriptions-section`, `planning-section`, `categorization-queue`, o uso de `PanelHeader` e `Segmented`
em Finanças e o que mais ficar sem uso. Server Actions de `subscriptions` e `planned_items` são trocadas pelas
de `bills`. O `recharts` sai do `package.json` se nada mais usar.

## 6. Migrações (rodadas pelo dono no SQL Editor, só com o OK dele)
1. `20260701000023_categories_dedupe.sql`: junta as repetidas e cria o índice único.
2. `20260701000024_review_rules.sql`: `transactions.reviewed` e `category_rules`.
3. `20260701000025_bills.sql`: `bills`, `bill_payments` e a cópia de `subscriptions` e `planned_items`.
O código só vai para a `main` depois das três rodadas.

## 7. Fora desta onda
Orçamento e metas; apagar `subscriptions`, `planned_items` e `monthly_limit`; mudanças na integração Pluggy
além de aplicar regras e `reviewed`; outras áreas.

## 8. Conferência
Cada etapa: `npm run build`, varredura de travessões em `src`. No fim: as 4 abas e todas as janelas no PC e em
375px, com dados reais depois das migrações; revisar e criar regra; pagar fatura sem mudar "Saiu"; conta
mensal ligada sozinha a um lançamento; categorias sem repetição; console sem erro.

## 9. Ajustes do planejamento (07/12/2026)
Detalhes decididos ao escrever o plano (`docs/superpowers/plans/2026-12-07-onda25-financas.md`), sem mudar as decisões acima:
- Categorias repetidas: a chave é `lower(btrim(name))` (coluna gerada `name_key`), sem depender da extensão unaccent. Fica a categoria com ícone do catálogo e, no empate, o menor `id`. `bills` e `category_rules` ainda não existem quando essa migração roda, por isso só `transactions`, `subscriptions` e `planned_items` são reapontadas.
- Regras: o `pattern` é gravado já normalizado (minúsculas, sem acento, só letras e números), com único por `user_id` + `pattern`. A regra bate no começo de uma palavra da descrição.
- Importação OFX: linha que o usuário já categorizou na tela de importar chega revisada; linha sem categoria recebe a da regra e chega para revisar.
- "Para revisar" mostra os pendentes de todos os meses (é uma caixa de entrada), não só do mês visto.
- `bills.legacy_source` torna a cópia de `subscriptions` e `planned_items` segura para rodar duas vezes.
- A série mensal de gastos (`getMonthlyExpenseSeries`) sai junto com o gráfico, por isso não precisa da regra nova.
