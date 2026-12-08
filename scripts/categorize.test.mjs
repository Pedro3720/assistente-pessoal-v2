// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/categorize.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { merchantKey } from "../src/lib/finance/merchant-key.ts";
import { suggestCategory, isCardPaymentText, buildHistory } from "../src/lib/finance/categorize.ts";
import { isOwnTransfer } from "../src/lib/finance/own-transfer.ts";
import { CATS } from "./fixtures/import-fixtures.mjs";

test("merchantKey junta variações da mesma loja", () => {
  assert.equal(merchantKey("DL *UberRides"), "uberrides");
  assert.equal(merchantKey("DL*UberRides"), "uberrides");
  assert.equal(merchantKey("PIX RECEBIDO: DANIELLE DE LIMA VIAN"), "danielle lima via");
  assert.equal(merchantKey("Pix recebido: Danielle de Lima Viana"), "danielle lima via");
  assert.equal(merchantKey("IFD*IFOOD CLUB"), "ifood club");
  assert.equal(merchantKey("JIM.COM* DANIELLE DE (Parcela 05 de 12)"), "danielle");
  assert.equal(merchantKey("99"), "99");
});


test("suggestCategory: regra, histórico, palavra, nenhuma", () => {
  const ctx = {
    rules: [{ pattern: "barzin", category_id: 3 }],
    history: {
      uberrides: [
        { categoryId: 2, type: "expense", count: 5, last: "2026-11-01" },
        { categoryId: 3, type: "expense", count: 5, last: "2026-11-20" },
      ],
    },
    categories: CATS,
  };
  assert.deepEqual(suggestCategory("BARZIN RJ CHOPERIA", "expense", ctx), { categoryId: 3, source: "rule" });
  // empate no histórico: vence a usada por último
  assert.deepEqual(suggestCategory("DL *UberRides", "expense", ctx), { categoryId: 3, source: "history" });
  assert.deepEqual(suggestCategory("Uber UBER *TRIP", "expense", ctx), { categoryId: 2, source: "keyword" });
  assert.deepEqual(suggestCategory("LOJA DESCONHECIDA", "expense", ctx), { categoryId: null, source: "none" });
  // histórico de despesa não vale para receita
  assert.deepEqual(suggestCategory("DL *UberRides", "income", ctx), { categoryId: null, source: "none" });
  assert.equal(isCardPaymentText("PAGTO FATURA CARTAO"), true);
  assert.equal(isCardPaymentText("PIX ENVIADO"), false);
});

test("isOwnTransfer reconhece o titular com nome cortado", () => {
  const h = "MARIA TITULAR DA CONTA SILVA";
  assert.equal(isOwnTransfer("PIX ENVIADO: MARIA TITULAR DA CONT", h), true);
  assert.equal(isOwnTransfer("Pix recebido: Maria Titular da Conta Silva", h), true);
  assert.equal(isOwnTransfer("PIX ENVIADO: Fulano de Tal", h), false);
  assert.equal(isOwnTransfer("PIX ENVIADO: MARIA", h), false);
  assert.equal(isOwnTransfer("PAGTO ELETRON COBRANCA: MARIA TITULAR DA CONT", h), false);
  assert.equal(isOwnTransfer("PIX ENVIADO: MARIA TITULAR DA CONT", null), false);
});

test("buildHistory conta usos por loja e tipo", () => {
  const h = buildHistory([
    { description: "DL *UberRides", type: "expense", category_id: 2, occurred_on: "2026-11-01" },
    { description: "DL*UberRides", type: "expense", category_id: 2, occurred_on: "2026-11-09" },
    { description: "Loja (5/12)", type: "expense", category_id: 3, occurred_on: "2026-10-01" },
    { description: "Sem cat", type: "expense", category_id: null, occurred_on: "2026-10-01" },
  ]);
  assert.deepEqual(h.uberrides, [{ categoryId: 2, type: "expense", count: 2, last: "2026-11-09" }]);
  assert.deepEqual(h.loja, [{ categoryId: 3, type: "expense", count: 1, last: "2026-10-01" }]);
  assert.equal(h["sem cat"], undefined);
});

test("merchantKey separa homônimos, ignora descrição genérica e usa quem recebeu", () => {
  assert.notEqual(merchantKey("PIX ENVIADO: Maria Silva Santos"), merchantKey("PIX ENVIADO: Maria Silva Souza"));
  assert.equal(merchantKey("PAG BOLETO BANCARIO"), "");
  assert.equal(merchantKey("PAGAMENTO ON LINE"), "");
  assert.equal(merchantKey("PIX ENVIADO"), "");
  assert.equal(merchantKey("PAGTO ELETRON COBRANCA: ADMINISTRADORA EXEMPLO"), "administradora exemplo");
  assert.equal(merchantKey("LOJA PARC 03/10"), "loja");
});

test("isOwnTransfer: palavra diferente, nome mais longo ou curto sem corte é outra pessoa", () => {
  assert.equal(isOwnTransfer("PIX ENVIADO: JOAO PEDRO SILVANO", "JOAO PEDRO SILVA"), false);
  assert.equal(isOwnTransfer("PIX ENVIADO: JOAO PEDRO SILVA FILHO", "JOAO PEDRO SILVA"), false);
  assert.equal(isOwnTransfer("PIX ENVIADO: JOAO PEDRO SILVA", "JOAO PEDRO SILVA SANTOS"), false);
  assert.equal(isOwnTransfer("PIX ENVIADO: JOAO PEDRO SILVA SANT", "JOAO PEDRO SILVA SANTOS"), true);
  // parente com os mesmos primeiros nomes, curto demais para ser corte do banco
  assert.equal(isOwnTransfer("PIX ENVIADO: PEDRO VICTOR VIANA", "PEDRO VICTOR VIANA PINHEIRO"), false);
  assert.equal(isOwnTransfer("Pix enviado: Joao Pedro Silva", "JOAO PEDRO SILVA"), true);
});

test("histórico ignora categoria apagada e descrição genérica", () => {
  const ctx = {
    rules: [],
    history: { uberrides: [{ categoryId: 99, type: "expense", count: 3, last: "2026-11-01" }] },
    categories: CATS,
  };
  assert.deepEqual(suggestCategory("DL *UberRides", "expense", ctx), { categoryId: 2, source: "keyword" });
  const h = buildHistory([{ description: "PAG BOLETO BANCARIO", type: "income", category_id: 4, occurred_on: "2026-11-01" }]);
  assert.deepEqual(h, {});
});

test("merchantKey ignora a palavra estorno", () => {
  assert.equal(merchantKey("ESTORNO LOJA EXEMPLO"), merchantKey("LOJA EXEMPLO"));
  assert.equal(merchantKey("ESTORNO LOJA EXEMPLO"), "loja exemplo");
});
