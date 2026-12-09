# Onda 30: Dashboard, rosca dos maiores gastos

Data: 08/12/2026. Pedido do dono: melhorar o visual dos 4 cards do topo e do card "Finanças do mês" do Dashboard, com inspiração em outros dashboards.

## Histórico da decisão
- Primeiro desenho (aprovado e depois revisto pelo dono): cards do topo com selo e linha de contexto, e o card Finanças do mês com o gráfico de ritmo da Onda 29.
- **Revisão do dono na prévia final:** "gostei mais da pegada minimalista dos 4 quadrados de cima"; o único ponto a mudar é o gráfico, e o de ritmo do Resumo não serve para o Dashboard. Pedido: algo mais simples, que mostre bem os gastos, uma pizza com os 4 maiores gastos.
- Descartados: cards com contexto, painel único, bento, ritmo compacto, meia-lua, barras com categorias e pizza cheia (sem furo).

## Decisões do dono
1. **Os 4 cards do topo não mudam.**
2. **Rosca** (com furo) no lugar do anel de porcentagem, com o total que saiu no meio.
3. **4 maiores categorias de gasto + fatia "Outros"** (soma do resto, cinza `#64748b`), para a rosca fechar 100% do que saiu.

## Card Finanças do mês
- Cabeçalho "Finanças do mês" com link "Ver resumo" para `/financas`.
- Subtítulo "Maiores gastos".
- Rosca de 140px: fatias na cor da categoria (a mesma de `categoryTotals`, igual ao Resumo), pequeno espaço entre fatias; no meio "Saiu" e o total do mês sem "R$".
- Legenda ao lado da rosca: bolinha da cor, nome (corta com reticências), valor e porcentagem. Cada categoria é link para `/financas?aba=lancamentos&cat=<id>` (mesmo destino do Resumo); "Outros" não é link.
- Embaixo, como hoje: barras Receitas e Despesas e a linha Saldo do mês.
- Sem gastos no mês: no lugar da rosca, "Nenhum gasto neste mês ainda.".
- Celular: rosca menor (112px) e legenda sem cortar valores (nome trunca primeiro).

## Dados
- `getDashboardData` devolve `finance.topSpend`: resultado de `topSpend(categoryTotals(monthTransactions, categories), 4)`.
- Função pura nova `topSpend(totals, n)` em `src/lib/finance/top-spend.ts`: as `n` primeiras categorias e, se sobrar alguma, um item `{ key: "outros", name: "Outros", total: soma, share: soma das frações, color: "#64748b" }`.
- Sem migração.

## Testes
- `scripts/top-spend.test.mjs`: menos de 4 categorias (sem "Outros"), exatamente 4, mais de 4 (soma e fração do "Outros"), lista vazia.
- Build e conferência no app (desktop e celular 375px).

## Fora do escopo
- Ajuste dos números no celular do Resumo de Finanças (pedido separado do dono, feito depois desta onda).
