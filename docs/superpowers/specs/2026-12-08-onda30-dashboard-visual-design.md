# Onda 30: Dashboard mais visual (cards do topo e Finanças do mês)

Data: 08/12/2026. Pedido do dono: deixar mais bonitos os 4 cards do topo do Dashboard e o card "Finanças do mês", com inspiração em outros dashboards, na mesma linha da Onda 29 (Resumo de Finanças).

## Pesquisa (resumo)
- Cards de KPI com linha de contexto e detalhe visual (shadcn/Creative Tim, Preline, 21st.dev).
- Tendência 2026 de dashboards escuros mais densos, sem "grade de cards coloridos" vazios.
- Vidro fosco funciona melhor em cards de indicador sobre fundo (SuperDesign), caso do Zênite.
- Orçamento com sinal claro do que já foi gasto (ScreensDesign, Ringfence).

## Decisões do dono (com alternativas descartadas)
1. **Cards do topo: A, "cards com contexto".** Descartados: B painel único (um bloco dividido em 4) e C bento com o saldo em destaque.
2. **Finanças do mês: A, "ritmo compacto"**, versão menor do gráfico do Resumo. Descartados: B meia-lua com maiores gastos e C barras Entrou x Saiu com categorias.
3. **Canto do card Saldo: etiqueta de situação**, não mini gráfico (o gráfico já fica no card de baixo; evitar repetir).

## Cards do topo
Componente novo do Dashboard (`src/components/dashboard/glance-card.tsx`); o `StatCard` compartilhado não muda, porque outras telas usam.
Cada card: ícone em quadrado com a cor do card (fundo da cor a 16%), selo opcional no canto direito, valor grande, rótulo e uma área de contexto embaixo. O card inteiro é link para a página dele (como hoje).

| Card | Cor | Selo no canto | Contexto embaixo |
|---|---|---|---|
| Saldo do mês | vermelho se saldo < 0, verde se > 0, branco se 0 | "Saiu mais que entrou" (vermelho) quando saiu > entrou; "Sobrando" (verde) quando entrou > saiu; nenhum quando iguais | "Entrou X · Saiu Y" (valores sem centavos, verde e vermelho) |
| Eventos hoje | azul `#60a5fa` | "Hoje livre" quando 0 eventos hoje | "Próximo: <Hoje/Amanhã/dd/mm> <hora>, <título>" do primeiro evento de `upcoming`; "Nada marcado" sem eventos |
| Tarefas pendentes | roxo `#a78bfa` | "N atrasada(s)" (vermelho) quando N > 0 | barra dividida por prioridade (alta `#f87171`, média `#fbbf24`, baixa `#60a5fa`, proporcional à contagem) e "N vence(m) nesta semana" (hoje até hoje+6) ou "Nada vence nesta semana" |
| Faturas abertas | âmbar `#fcd34d` | nenhum | barra com um segmento por cartão com fatura > 0, na cor do cartão, e a legenda "Nome valor" de cada um; "Nenhuma fatura aberta" quando todas zeradas |

- Valor: `text-xl` no celular e `md:text-[28px]`, `tabular-nums`, `truncate`; o contexto também trunca. Nada estoura no grid 2 por 2 do celular.
- Mantém `AnimatedNumber` nos valores.

## Card Finanças do mês (ritmo compacto)
- Cabeçalho "Finanças do mês" com link "Ver resumo" para `/financas`.
- "Saiu até hoje" com o valor grande em vermelho e selo "N% do que entrou" (sem selo quando não entrou nada).
- `SpendPaceChart` da Onda 29 reaproveitado como está (este mês, mês passado tracejado, linha pontilhada do que entrou, detalhe ao passar o dedo).
- Embaixo, separador e as linhas "Entrou" (verde) e "Saldo do mês" (vermelho se negativo, verde se não).
- Sai o anel de porcentagem e as barras de Receitas e Despesas.
- Sem gasto e sem entrada no mês: mostra "Nenhum gasto neste mês ainda." no lugar do gráfico.

## Dados
- `getDashboardData` passa a devolver também: `finance.pace` e `finance.prevPace` (com `spendPace` e `getMonthSpendRows` do mês anterior, que pode falhar e virar `null`), `finance.totalDays`, `finance.cards` (nome, cor e fatura de cada cartão) e `taskGlance`.
- Lógica pura nova em `src/lib/dashboard/glance.ts`:
  - `taskGlance(tasks, today)` → `{ overdue, dueThisWeek, high, medium, low }` só das pendentes.
  - `invoiceSplit(cards)` → cartões com fatura > 0, do maior para o menor.
  - `balanceTone(income, expense)` → `"deficit" | "surplus" | "even"`.
  - `spentShare(income, expense)` → porcentagem inteira ou `null` sem entrada.
- Sem migração.

## Testes
- `scripts/dashboard-glance.test.mjs` cobre as quatro funções (atrasadas e semana na virada de mês, prioridade, fatura zerada fora, saldo igual, sem entrada).
- Build e conferência no app (desktop e celular 375px).

## Fora do escopo
- Ajuste dos números no celular do Resumo de Finanças (pedido separado do dono, feito depois desta onda).
