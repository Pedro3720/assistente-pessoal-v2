# Onda 25: pesquisa de lógica para Finanças

Data: 2026-12-07. Etapa anterior ao spec: como outros apps de finanças funcionam, para decidir o que
o Zênite copia, adapta ou descarta. Ainda não é decisão, é material para o brainstorming.

## 1. O que o Zênite já tem (base reaproveitável)

- Contas (saldo calculado, manual ou automática via Pluggy), cartões com ciclo de fatura, parcelas e
  previsão das próximas faturas.
- Lançamentos (receita, despesa, transferência, pagamento de fatura), importação OFX, Open Finance.
- Categorias com limite mensal, donut por categoria, série de gastos de 9 meses.
- Recorrentes (assinaturas, com candidatos detectados no histórico) e Agendadas (contas previstas do mês).
- Fila "para categorizar" do que chega sozinho.
- Seis abas por URL: Visão geral, Transações, Contas, Cartões, Agendadas, Recorrentes.
- Regra da Onda 20: pagamento de fatura conta como despesa (o gasto entra na compra e no pagamento).

## 2. Padrões encontrados

| Padrão | Quem faz | Como funciona |
|---|---|---|
| **Caixa de revisão** | Copilot | Tudo que chega fica "para revisar" até você confirmar; marcador em toda lista; revisão em lote; depois de ~30 revisões o app sugere categoria sozinho |
| **Regras de categoria** | Copilot, Monarch | "Sempre que a descrição tiver X, categoria Y"; criada a partir de uma correção |
| **Próximos pagamentos** | Copilot, Monarch | Faixa horizontal com as próximas contas recorrentes; calendário de contas |
| **Recorrentes fora do gráfico** | Copilot | O gráfico de gasto do mês ignora fixos (aluguel), para mostrar o gasto que você controla |
| **Livre para gastar** | Simple, NEKO, SafeSpend | Saldo menos o que já está comprometido (contas e faturas até a próxima entrada); às vezes dividido pelos dias restantes |
| **Orçamento por categoria** | Mobills, Copilot | Limite por categoria, alerta ao chegar no limite, "ainda pode gastar R$ X" ao lançar; Copilot leva a sobra para o mês seguinte |
| **Orçamento flexível** | Monarch | Três baldes: Fixos, Não mensais (IPVA, anuidade) e Flexível (um número só para o resto) |
| **Base zero** | YNAB | Todo real que entra recebe uma função; compra no cartão move o dinheiro da categoria para a "reserva da fatura" |
| **Cartão como dívida** | YNAB, Monarch | A compra é a despesa; o pagamento da fatura é transferência (não conta de novo) |
| **Cartão no estilo brasileiro** | Mobills, Organizze | Despesa de cartão separada da despesa de conta, com a fatura em que cai; despesas fixas por cartão |
| **Fluxo de caixa e projeção** | Monarch, Copilot | Entradas menos saídas por mês, comparação com meses e anos anteriores; saldo projetado semanas à frente |
| **Resumo do mês** | Copilot, Mobills | Fechamento do mês: quanto entrou, saiu, comparação com a média |

## 3. Pontos que pedem decisão do dono

1. Qual pergunta a tela inicial de Finanças responde primeiro (livre para gastar, orçamento, saldo).
2. Modelo de orçamento: limites por categoria (como hoje), baldes do Monarch ou base zero.
3. Cartão: manter "compra e pagamento contam" (Onda 20) ou passar o pagamento a transferência.
4. Revisão: transformar a fila "para categorizar" numa caixa de revisão com regras.
5. Abas: juntar Agendadas e Recorrentes em "Próximos pagamentos"? Quantas abas ficam.

## Fontes
- Copilot: help.copilot.money (Dashboard, To Review, Upcoming, regras), reviews Penny Hoarder e 9to5mac.
- Monarch: help.monarch.com (Flex budgeting), reviews NerdWallet, Experian, CNBC.
- YNAB: support.ynab.com (Credit Cards, Assigning Your Money).
- Mobills e Organizze: mobills.zendesk.com, mobills.com.br, Canaltech, Serasa.
- Livre para gastar: descrições na App Store de SafeSpend, NEKO, Keep Above; Penny Hoarder sobre o Simple.
