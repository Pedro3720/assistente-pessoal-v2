# Onda 29: visual do Resumo de Finanças (card do mês e gastos por categoria)

Data: 08/12/2026. Branch: `onda29-resumo-visual`. Prévia aprovada: `.superpowers/brainstorm/onda28/content/resumo-final.html`.

## Problema

No Resumo de Finanças, o card do mês (Entrou, Saiu, Resultado com duas barras) e o card "Gastos por categoria"
(lista com barras finas) são pouco informativos e pouco bonitos. O dono pediu um redesenho inspirado em outros
apps de finanças.

Referências pesquisadas: Copilot Money (gasto acumulado do mês contra o mês anterior), Monarch (resumo de fluxo de
caixa e treemap), Revolut (pizza por categoria), estudos de dashboards escuros (Contra, ScreensDesign: ligar a
categoria aos lançamentos dela, legenda que liga cor e nome).

## Decisões do dono (com as alternativas descartadas)

1. **Card do mês: "Ritmo do mês"** (opção B). Os três valores em linha e um gráfico do gasto acumulado dia a dia.
   Descartadas: resultado em destaque com barra de proporção (A) e colunas lado a lado (C).
2. **Com a linha do mês anterior** no gráfico, para comparar o ritmo. Descartado: só o mês atual.
3. **Gastos por categoria: barra única empilhada e lista com ícone colorido** (opção B). Descartadas: rosca com
   total no centro (A) e blocos/treemap (C).
4. **Lista mostra todas as categorias.** Descartado: as 6 maiores com "Ver todas".
5. **Clicar na categoria abre a aba Lançamentos filtrada por ela** no mesmo mês. Descartado: lista só visual.

O card "Sobra hoje" (Tenho, Devo) não muda.

## Desenho

### Dados do gráfico (`src/lib/finance/spend-pace.ts`, novo, puro)

```ts
type PaceTx = { amount: number; type: string; card_id: number | null; is_transfer: boolean; is_card_payment: boolean; occurred_on: string };
/** Gasto acumulado por dia (índice 0 = dia 1) até `lastDay`, com a regra de "Saiu" (month-totals.ts). */
export function spendPace(txs: PaceTx[], year: number, month: number, lastDay: number): number[];
```

- Mesma regra de `monthTotals`: compra soma, estorno no cartão subtrai, transferência e pagamento de fatura ficam
  fora. Cada ponto acumulado nunca fica abaixo de zero.
- `lastDay`: hoje no mês atual; o último dia do mês em meses passados e futuros.

### Busca do mês anterior (`src/lib/data/finance.ts`)

`getMonthSpendRows(year, month)`: só as colunas de `PaceTx`, entre o primeiro e o último dia do mês. Usada pela
página para a linha do mês anterior (`spendPace(..., últimoDiaDoMêsAnterior)`). Erro na busca: o gráfico sai sem a
linha do mês anterior (não derruba o Resumo).

### Card do mês (`summary-view.tsx` + `spend-pace-chart.tsx`, novo, client)

- Título "Dezembro de 2026"; Entrou (verde), Saiu (branco), Resultado (vermelho se negativo) em três colunas.
- Gráfico SVG (viewBox 320x130, largura total do card): área e linha vermelhas do gasto acumulado deste mês com
  ponto no último dia; linha branca tracejada do mês anterior em todos os dias dele; linha verde pontilhada
  horizontal na altura de "Entrou"; eixo com os dias 1, 15 e o último. Escala: o maior entre Entrou, os dois
  acumulados, vezes 1,05.
- Mouse ou toque sobre o gráfico: linha vertical e balão "Dia N / Este mês: R$ / Mês passado: R$".
- Legenda: "Saiu neste mês", "Mês passado", "Entrou".
- Frase de comparação: no mês atual "Até hoje você gastou R$ X a mais (ou a menos) que no mesmo dia do mês
  passado."; em outro mês "Você gastou R$ X a mais (ou a menos) que no mês anterior.". Diferença menor que R$ 1:
  "Você está no mesmo ritmo do mês passado.". Sem a linha do mês anterior, a frase não aparece.
- Sem gasto e sem entrada no mês: o gráfico dá lugar ao texto "Nenhum gasto neste mês ainda.".
- A nota "Pagamento de fatura e transferência não entram em Saiu: a compra já contou." continua.

### Gastos por categoria (`summary-view.tsx`)

- Cabeçalho com o título e o total do mês à direita.
- Barra empilhada única (altura 14px, segmentos proporcionais ao gasto, mínimo 3px, espaço de 3px, cantos de 4px).
- Lista de todas as categorias: quadrado de 36px com o ícone real da categoria na cor dela sobre fundo da mesma cor
  a 16%, nome, "N% do mês", valor e seta. A linha é um link para
  `/financas?aba=lancamentos&cat=<id ou none>` (com `m` quando o mês não é o atual).
- Paleta (`category-totals.ts`) passa de 8 para 12 cores: acrescenta `#06b6d4`, `#84cc16`, `#d946ef`, `#6366f1`.

### Filtro por categoria vindo da URL (`transactions-view.tsx`)

- O filtro de categoria começa com `?cat=` da URL e acompanha a mudança dela (mesmo padrão do `?filtro=revisar`).

## Fora do escopo

- Card "Sobra hoje", outras abas, Dashboard.
- Orçamento por categoria (`monthly_limit`).

## Testes e validação

- `scripts/spend-pace.test.mjs`: acumulado com compra, estorno, transferência e pagamento de fatura; `lastDay`
  cortando o mês; acumulado nunca negativo.
- `npm test`, `npx tsc --noEmit`, `npm run build`, varredura `rg "—|–" src`, conferência no navegador do Resumo
  (gráfico, balão, lista e clique levando ao filtro).
