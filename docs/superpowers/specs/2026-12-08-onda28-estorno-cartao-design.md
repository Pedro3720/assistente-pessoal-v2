# Onda 28b: estorno no cartão abate a fatura e o gasto do mês

Data: 08/12/2026. Branch: `onda28-importacao-pdf` (complemento da Onda 28, antes do merge).

## Problema

A importação do PDF da fatura grava um crédito no cartão (estorno de compra) como `type = "income"` com `card_id`.
Hoje esse lançamento:

- soma em "Entrou" do mês (`src/lib/data/finance.ts`, `totals.income`), inflando as entradas;
- não entra na fatura nem no limite usado (`src/lib/finance/invoice.ts` só soma `expense`), então a fatura do app
  fica maior que a do PDF;
- não abate o gasto da categoria da compra.

## Decisões (com o porquê)

1. **O estorno abate a fatura, libera limite e abate o gasto do mês.** "Saiu" do mês e o gasto da categoria do
   estorno caem pelo valor dele; "Entrou" não muda. Porquê: o estorno desfaz uma compra, não é dinheiro novo.
   Descartado: "só abate a fatura" (a compra devolvida continuaria contando inteira como gasto).
2. **Também dá para lançar estorno à mão.** Em "Compra no cartão" do formulário de novo lançamento aparece a
   chave "É estorno". Porquê: devolução sem importar PDF. Descartado: só pela importação.
3. **Sem migração: estorno é `type = "income"` com `card_id` preenchido.** O formulário nunca permitiu entrada em
   cartão e transferência nunca tem cartão, então "entrada + cartão" já significa crédito no cartão sem
   ambiguidade. Uma regra central decide isso para todos os cálculos. Descartados: coluna nova `is_refund`
   (migração manual e mais lugares para ensinar a descontar) e valor negativo (quebra a regra "valor sempre
   positivo" do app inteiro e o `check (amount >= 0)` do banco).
4. **A categoria do estorno é sempre de despesa** (a mesma da compra), para ele abater o gasto certo.

Hoje não há nenhum lançamento com `card_id` no banco, então não existe dado antigo a corrigir.

## Desenho

### Regra central

`src/lib/finance/card-credit.ts`:

```ts
/** Crédito no cartão (estorno): entrada ligada a um cartão. */
export function isCardCredit(t: { type: string; card_id: number | null }): boolean {
  return t.type === "income" && t.card_id != null;
}

/** Tipo de categoria que o lançamento usa: estorno usa categoria de despesa. */
export function categoryKindOf(t: { type: "income" | "expense"; card_id: number | null }): "income" | "expense" {
  return isCardCredit(t) ? "expense" : t.type;
}
```

### Fatura e limite (`src/lib/finance/invoice.ts`)

- `rows` passa a incluir os estornos do cartão no ciclo (além das compras), na mesma ordenação por data.
- Com ciclo: `total = soma(compras) - soma(estornos)`, nunca negativo (o `Math.max(total, 0)` atual fica).
- Sem ciclo (acumulado): o estorno também subtrai.
- `utilizado` (limite): o estorno subtrai, como o pagamento da fatura.
- O pagamento da fatura (`is_card_payment`) continua fora de `rows` e fora do total, como hoje.

### Totais do mês (`src/lib/data/finance.ts`)

- `income` (Entrou): exclui `isCardCredit`.
- `expense` (Saiu): `soma(compras) - soma(estornos do mês)`, nunca negativo. O Dashboard lê esses mesmos números.

### Gastos por categoria (`src/lib/finance/category-totals.ts`)

- O estorno subtrai do total da categoria dele (ou de "Sem categoria").
- Categoria que fica com total menor ou igual a zero (estorno de compra de outro mês) sai da lista; a fatia
  (`share`) é calculada sobre a soma das categorias que ficaram.

### Categorização (`src/lib/finance/import-rows.ts`, `src/lib/finance/merchant-key.ts`)

- Na fatura do cartão, o crédito que não é pagamento de fatura vira linha `normal` com `type = "income"`, mas a
  sugestão de categoria é feita como despesa: `suggestCategory(desc, "expense", ctx)`. Assim regra, histórico e
  palavra-chave procuram entre as categorias de despesa e o estorno da loja cai na categoria da compra.
- `merchantKey` ignora a palavra "estorno", para "ESTORNO LOJA X" ter a mesma chave de "LOJA X".

### Servidor

- `importStatement` (`src/lib/actions/import.ts`): na linha `normal` com destino cartão e `type = "income"`, a
  categoria é conferida como de despesa (`categoryKindOf`).
- `createTransaction` (`src/lib/actions/finance.ts`) já aceita `type = "income"` com `card_id` e não parcela
  (parcelamento só existe em `createInstallmentPurchase`, que com `type = "income"` já grava um lançamento só).
  O formulário, com a chave ligada, chama `createTransaction`. Sem mudança no servidor.
- `normalizeTx` já zera `bank_id` quando há `card_id`; o estorno não mexe em saldo de conta.

### Telas

- **Importação** (`import-modal.tsx`): a linha de estorno mostra a etiqueta "Estorno", valor em verde com "+" e
  o seletor de categoria com as categorias de despesa. A conferência do total da fatura já faz compras menos
  créditos e não muda.
- **Formulário** (`transaction-form-sheet.tsx`): em "Compra no cartão", a chave "É estorno". Ligada: o valor é
  o do estorno, as parcelas somem, a categoria continua de despesa e o lançamento é gravado como
  `type = "income"` com o `card_id` do cartão escolhido, num lançamento só. O aviso de "entra na fatura de X" continua.
- **Lista de lançamentos** (`transactions-view.tsx`) e **linhas da fatura** (`card-invoice-rows.tsx`): o estorno
  aparece com "+" em verde e a etiqueta "Estorno".
- **Detalhe do lançamento** (`transaction-sheet.tsx`): o título fica "Estorno" e o seletor de categoria usa
  `categoryKindOf(tx)`.
- Texto visível sem travessão.

## Fora do escopo

- Integração Pluggy (`src/lib/pluggy/client.ts`): ela grava todo `CREDIT` como entrada; numa conta de cartão, um
  pagamento de fatura vindo dela seria lido como estorno. A integração não está em uso; fica anotado no HANDOFF
  para tratar se ela voltar.
- Ligar o estorno à compra original (vínculo explícito entre os dois lançamentos).

## Testes

- `scripts/invoice.test.mjs` (novo): fatura com compra e estorno no ciclo (total = diferença, `rows` com os
  dois), estorno maior que as compras (total 0), limite usado descontando o estorno, cartão sem ciclo.
- `scripts/category-totals.test.mjs` (novo): estorno abatendo a categoria; categoria zerada sai da lista.
- Totais do mês: a soma de `income`/`expense` sai para uma função pura testável (`monthTotals`) em
  `src/lib/finance/month-totals.ts`, com teste em `scripts/month-totals.test.mjs`.
- `scripts/categorize.test.mjs`: crédito na fatura do cartão recebe categoria de despesa pelo histórico da compra;
  `merchantKey("ESTORNO LOJA X") === merchantKey("LOJA X")`.
- Validação: `npm test`, `npm run build`, varredura `rg "—|–" src`, e conferência no navegador até a tela de
  revisão da importação (sem clicar em "Importar") e do formulário com a chave "É estorno" (sem salvar).
