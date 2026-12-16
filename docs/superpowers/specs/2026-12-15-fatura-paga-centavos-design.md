# Fatura paga comparada em centavos (15/12/2026)

## Problema

Fatura de cartão paga com o valor exato aparecia como "Vence dd/mm" (estado `fechada`) em vez de "Fatura paga".

- Visto na conta demo: Itaú (fatura de 2.295,83 paga em 05/12) e Nubank (2.621,04 paga em 10/12).
- **Causa raiz:** `buildCardInvoice` soma as compras em ponto flutuante, da mais nova para a mais antiga. Nesses dois casos o total sai 2.295,8300000000004 e 2.621,0400000000004. Depois `invoiceStatus` compara `pago >= fatura_mes` com os números crus, e 2.295,83 é menor que 2.295,8300000000004.
- Reproduzido com o próprio código do app e as linhas da conta demo.
- Pode acontecer em qualquer conta, a real também: depende só da combinação de valores.

## Decisão

Comparar em centavos dentro de `invoiceStatus`: `Math.round(pago * 100) >= Math.round(fatura_mes * 100)`.

- É o padrão que o projeto já usa em outros lugares: `import-plan.ts`, `import-rows.ts` e `reconcile.ts` comparam em centavos.
- Aprovado pelo dono no chat ("Sim, corrigir"), depois da proposta "comparar em centavos".

**Alternativa descartada:** arredondar o total em `buildCardInvoice`.
- Ela muda o valor que várias telas recebem.
- A comparação é o único ponto onde a diferença decide alguma coisa: na tela, `formatBRL` já arredonda.
- Fica fora para manter uma mudança só.

## Fora do escopo

- Nenhuma mudança visual. O rótulo "Fatura paga" já existe, por isso não há prévia no navegador.
- Sem migração.

## Teste

`scripts/fatura-centavos.test.mjs`:
- o caso mínimo (0,10 + 0,20 pago com 0,30);
- o caso do Nubank pela `buildCardInvoice`;
- pagamento de um centavo a menos continua `fechada`.
