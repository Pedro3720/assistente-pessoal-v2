# Rosca do Dashboard em anel fino (Onda 33)

Data: 15/12/2026. Branch: `onda33-rosca`.

## Objetivo

Deixar o gráfico de rosca do card "Finanças do mês" (Dashboard) mais bonito e moderno, seguindo referências de apps de finanças. Hoje ele tem fatias grossas de canto reto, e a legenda corta nomes longos ("Empréstim...").

Referências pesquisadas: Budget Tracking Mobile App (Cansaas, Contra), Module Bank, Qazyna e FinPay (Dribbble). Também os guias de rosca do Adobe Spectrum, do PatternFly e do Nuxt Charts: no máximo 5 fatias, o total no centro e cantos levemente arredondados.

## Decisões (com o que foi descartado)

1. **Estilo: anel fino (A).** Descartados os segmentos soltos (B), porque fatias pequenas viravam pontinhos, e o neon com brilho (C). O dono escolheu na prévia.
2. **Legenda em duas linhas.** Nome inteiro em cima e "valor · %" embaixo, em cinza. Descartadas:
   - a de hoje, uma linha que corta o nome;
   - anel em cima com legenda embaixo, que ainda cortava e escondia o valor;
   - barrinhas, que perdiam o %.
3. **Selo no centro: % das receitas.** Descartados a comparação com o mês passado (pediria uma consulta a mais) e o centro sem selo.
4. **Destaque ao passar o mouse ou tocar.** Descartado deixar só o link.
5. **Desenho próprio em SVG, sem biblioteca.** Descartadas:
   - uma biblioteca de gráficos, que acrescenta cerca de 100 KB e não faz o vidro e as pontas do jeito pedido;
   - rosca só em CSS (`conic-gradient`), que não faz pontas redondas nem destaque por fatia.

## Design

**Anel:**
- `viewBox` 160x160, raio 62, traço de 11.
- Trilho em `rgb(255 255 255 / 0.06)` por baixo.
- Cada fatia é um `circle` com `stroke-dasharray`, `stroke-linecap="round"` e 5° de respiro entre as fatias. O comprimento já desconta a ponta redonda.
- Fatia menor que a ponta vira um ponto (comprimento mínimo 0,01).
- Com uma categoria só, o anel fica inteiro, sem respiro.
- As cores continuam as de `category-totals.ts`.

**Entrada:**
- Na primeira carga o anel se desenha em 700 ms (`stroke-dashoffset`, ease-out).
- Com `prefers-reduced-motion: reduce`, nada anima, nem a entrada nem o destaque.

**Centro:**
- "Saiu" (10px, branco 60%) e o total sem "R$" (Space Grotesk 15px, negrito).
- Embaixo, o selo "`N`% das receitas", com N = gasto / receita × 100, arredondado.
  - Acima de 100: tom negativo (fundo `rgb(251 113 133 / 0.16)`, texto `#fda4af`).
  - Até 100: tom positivo (fundo `rgb(74 222 128 / 0.14)`, texto `#86efac`).
  - Sem receita no mês (0): o selo não aparece.

**Legenda:**
- Duas linhas por categoria: bolinha da cor, nome inteiro (13px, quebra se precisar) e, embaixo, "**valor** · %" (11,5px, branco 55%, valor em branco).
- Continua sendo link para `/financas?aba=lancamentos&cat=<id>`. "Outros" e "Sem categoria" não são link.

**Destaque:**
- Ao passar o mouse ou focar pelo teclado numa linha da legenda ou numa fatia, a fatia ativa passa a traço 15 e as outras ficam com opacidade 0,35.
- A linha ativa ganha fundo `white/8%`.
- O centro troca para:
  - nome da categoria (10px, na cor da fatia, cortado em 18 caracteres com "...");
  - valor (16px);
  - "`P`% do total" (8,5px).
- Ao sair, volta ao total e ao selo. Transição de 200 ms.

**Toque no celular:**
- Com `pointerType` touch, o primeiro toque numa linha que é link só destaca (cancela a navegação) e o segundo abre os lançamentos.
- Tocar em "Outros", em "Sem categoria" ou numa fatia alterna o destaque.

**Acessibilidade:**
- O SVG mantém `role="img"` e `aria-label`.
- O texto do centro tem `aria-live="polite"`.
- Os links seguem focáveis, e o foco destaca como o mouse.

## Arquivos

- `src/lib/finance/donut.ts` (novo, puro):
  - `donutArcs(shares: number[], opts: { radius: number; width: number; gapDeg: number }): { length: number; startDeg: number }[]`
  - `incomeShare(expense: number, income: number): { pct: number; over: boolean } | null`
- `src/components/dashboard/spend-donut.tsx`: passa a `"use client"`, com o novo anel, a legenda e o destaque. Props: `items`, `total`, `income`.
- `src/app/(app)/page.tsx`: passa `income={income}` para o `SpendDonut`.
- `scripts/rosca.test.mjs`: testes de `donutArcs` e `incomeShare`.

## Testes

- **`donutArcs`:**
  - cada fatia começa onde a anterior terminou, mais o respiro;
  - a soma das fatias com os respiros dá 360°;
  - fatia minúscula fica com o comprimento mínimo;
  - uma fatia só dá anel inteiro.
- **`incomeShare`:** 5534,89 e 3291,42 dão 168 e `over: true`; 1000 e 2000 dão 50 e `over: false`; receita 0 dá `null`.
- **No app:**
  - Dashboard no computador e em 375px;
  - destaque com mouse, teclado e toque (emulação mobile);
  - redução de movimento;
  - mês sem receita;
  - `npm run build` e `npm test`.

## Fora do escopo

- Subcategorias de gasto: anotadas no HANDOFF para depois.
- A lista "Gastos por categoria" do Resumo de Finanças não muda nesta onda.

## Ajuste de 15/12/2026 (centro maior)

Pedido do dono depois de ver no ar: "Saiu" e o valor estavam pequenos demais.

- **Selo removido.** A decisão 3 foi revertida: o "% das receitas" sai do centro e `incomeShare` sai do código. O % de cada categoria continua na legenda.
- **Centro maior:**
  - "Saiu" passa a 13px e o valor a 22px.
  - Valor com mais de 8 caracteres cai para 19px, para não encostar no anel.
  - No destaque, o centro mostra só o nome (12px, cortado em 16 caracteres) e o valor, sem "% do total".
- **Anel maior:**
  - 160px quando a legenda fica embaixo e quando o card tem 380px ou mais;
  - 144px entre 340 e 380px.
  - A legenda vai ao lado só a partir de 340px de card (antes 300px). Assim, no celular, o anel fica centralizado e a legenda inteira embaixo.

