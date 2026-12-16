# Fatura paga comparada em centavos: plano

**Objetivo:** fatura paga com o valor exato aparece como "Fatura paga".
**Spec:** `docs/superpowers/specs/2026-12-15-fatura-paga-centavos-design.md`.

## Task 1: teste e correção em `src/lib/finance/invoice-status.ts`

1. Criar `scripts/fatura-centavos.test.mjs` com três casos:
   - 0,10 + 0,20 com pagamento de 0,30 dá `paga`;
   - as compras do ciclo do Nubank da conta demo pela `buildCardInvoice`, com pagamento de 2.621,04, dão `paga`;
   - pagamento de 0,29 numa fatura de 0,30 dá `fechada`.
2. Rodar e ver os dois primeiros falharem (estado `fechada`).
3. Em `invoiceStatus`, trocar `pago >= card.fatura_mes` por `Math.round(pago * 100) >= Math.round(card.fatura_mes * 100)`.
4. Rodar `npm test` (tudo verde), `npx tsc --noEmit` e `npm run build`.
5. Conferir na conta demo, em Contas e cartões: Itaú e Nubank mostram "Fatura paga".
6. Commit, HANDOFF e Obsidian.
