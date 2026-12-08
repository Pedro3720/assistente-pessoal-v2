// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/estorno.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { isCardCredit, categoryKindOf } from "../src/lib/finance/card-credit.ts";
import { monthTotals } from "../src/lib/finance/month-totals.ts";
import { buildCardInvoice } from "../src/lib/finance/invoice.ts";
import { categoryTotals } from "../src/lib/finance/category-totals.ts";

let seq = 0;
/** Lançamento inventado com os campos de Transaction. */
function tx(p) {
  seq += 1;
  return {
    id: seq, description: "x", amount: 0, type: "expense", category_id: null, bank_id: null, card_id: null,
    is_card_payment: false, occurred_on: "2026-11-10", purchase_group: null, installments: 1, installment_no: 1,
    is_transfer: false, transfer_group: null, external_id: null, source: "manual", reviewed: true, ...p,
  };
}

test("isCardCredit e categoryKindOf", () => {
  assert.equal(isCardCredit({ type: "income", card_id: 7 }), true);
  assert.equal(isCardCredit({ type: "income", card_id: null }), false);
  assert.equal(isCardCredit({ type: "expense", card_id: 7 }), false);
  assert.equal(categoryKindOf({ type: "income", card_id: 7 }), "expense");
  assert.equal(categoryKindOf({ type: "income", card_id: null }), "income");
  assert.equal(categoryKindOf({ type: "expense", card_id: null }), "expense");
});

// fecha dia 29, vence dia 8: a fatura de dezembro/2026 vai de 2026-10-30 a 2026-11-29
const CARD = { id: 7, closing_day: 29, due_day: 8, opening_invoice: 0 };

test("fatura: estorno entra nas linhas e abate o total e o limite usado", () => {
  const compra = tx({ amount: 100, card_id: 7, occurred_on: "2026-11-10" });
  const estorno = tx({ amount: 30, type: "income", card_id: 7, occurred_on: "2026-11-15" });
  const pagamento = tx({ amount: 50, card_id: 7, is_card_payment: true, bank_id: 1, occurred_on: "2026-11-08" });
  const all = [compra, estorno, pagamento];
  const inv = buildCardInvoice(CARD, all, all, 2026, 12);
  assert.deepEqual(inv.window, { start: "2026-10-30", end: "2026-11-29" });
  assert.equal(inv.total, 70);
  assert.deepEqual(inv.rows.map((r) => r.id), [estorno.id, compra.id]);
  // limite: 100 de compra, menos 30 de estorno, menos 50 de pagamento
  assert.equal(inv.utilizado, 20);
});

test("fatura: estorno maior que as compras não deixa o total negativo", () => {
  const all = [
    tx({ amount: 10, card_id: 7, occurred_on: "2026-11-10" }),
    tx({ amount: 40, type: "income", card_id: 7, occurred_on: "2026-11-12" }),
  ];
  const inv = buildCardInvoice(CARD, all, all, 2026, 12);
  assert.equal(inv.total, 0);
  assert.equal(inv.utilizado, 0);
});

test("fatura sem ciclo: estorno também abate o acumulado", () => {
  const card = { id: 7, closing_day: null, due_day: null, opening_invoice: 0 };
  const all = [
    tx({ amount: 100, card_id: 7, occurred_on: "2026-12-02" }),
    tx({ amount: 25, type: "income", card_id: 7, occurred_on: "2026-12-05" }),
  ];
  const inv = buildCardInvoice(card, all, all, 2026, 12);
  assert.equal(inv.window, null);
  assert.equal(inv.total, 75);
  assert.equal(inv.rows.length, 2);
});

test("monthTotals: estorno sai de Entrou e abate Saiu", () => {
  const t = monthTotals([
    tx({ amount: 1000, type: "income", bank_id: 1 }),
    tx({ amount: 200, bank_id: 1 }),
    tx({ amount: 100, card_id: 7 }),
    tx({ amount: 30, type: "income", card_id: 7 }),
    tx({ amount: 500, card_id: 7, bank_id: 1, is_card_payment: true }),
    tx({ amount: 50, bank_id: 1, is_transfer: true }),
    tx({ amount: 50, type: "income", bank_id: 2, is_transfer: true }),
  ]);
  assert.deepEqual(t, { income: 1000, expense: 270, balance: 730 });
});

test("monthTotals: estorno maior que os gastos deixa Saiu em zero", () => {
  const t = monthTotals([tx({ amount: 10, card_id: 7 }), tx({ amount: 40, type: "income", card_id: 7 })]);
  assert.deepEqual(t, { income: 0, expense: 0, balance: 0 });
});

test("categoryTotals: estorno abate a categoria e categoria zerada sai", () => {
  const cats = [
    { id: 1, name: "Alimentação", icon: "utensils", kind: "expense", monthly_limit: null },
    { id: 2, name: "Lazer", icon: "gamepad-2", kind: "expense", monthly_limit: null },
  ];
  const out = categoryTotals(
    [
      tx({ amount: 100, card_id: 7, category_id: 1 }),
      tx({ amount: 40, type: "income", card_id: 7, category_id: 1 }),
      tx({ amount: 20, type: "income", card_id: 7, category_id: 2 }),
      tx({ amount: 60, bank_id: 1, category_id: null }),
    ],
    cats
  );
  assert.deepEqual(out.map((c) => [c.key, c.total]), [["1", 60], ["none", 60]]);
  assert.deepEqual(out.map((c) => c.share), [0.5, 0.5]);
});
