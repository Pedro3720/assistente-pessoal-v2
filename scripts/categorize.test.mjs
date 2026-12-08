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
  assert.equal(merchantKey("PIX RECEBIDO: DANIELLE DE LIMA VIAN"), "danielle lima");
  assert.equal(merchantKey("Pix recebido: Danielle de Lima Viana"), "danielle lima");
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
  assert.equal(isOwnTransfer("PIX ENVIADO: MARIA TITULAR DA CO", h), true);
  assert.equal(isOwnTransfer("Pix recebido: Maria Titular da Conta Silva", h), true);
  assert.equal(isOwnTransfer("PIX ENVIADO: Fulano de Tal", h), false);
  assert.equal(isOwnTransfer("PIX ENVIADO: MARIA", h), false);
  assert.equal(isOwnTransfer("PAGTO ELETRON COBRANCA: MARIA TITULAR DA CO", h), false);
  assert.equal(isOwnTransfer("PIX ENVIADO: MARIA TITULAR DA CO", null), false);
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
