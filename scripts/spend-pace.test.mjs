// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/spend-pace.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { spendPace, paceComparison, daysInMonth } from "../src/lib/finance/spend-pace.ts";

const t = (p) => ({ amount: 0, type: "expense", card_id: null, is_transfer: false, is_card_payment: false, occurred_on: "2026-12-01", ...p });

test("spendPace acumula a regra de Saiu dia a dia", () => {
  const pace = spendPace(
    [
      t({ amount: 100, occurred_on: "2026-12-01" }),
      t({ amount: 50, card_id: 7, occurred_on: "2026-12-03" }),
      t({ amount: 30, type: "income", card_id: 7, occurred_on: "2026-12-03" }),
      t({ amount: 999, is_transfer: true, occurred_on: "2026-12-02" }),
      t({ amount: 999, is_card_payment: true, card_id: 7, occurred_on: "2026-12-02" }),
      t({ amount: 500, type: "income", occurred_on: "2026-12-02" }),
      t({ amount: 40, occurred_on: "2026-12-05" }),
      t({ amount: 70, occurred_on: "2026-11-30" }),
    ],
    2026, 12, 4
  );
  assert.deepEqual(pace, [100, 100, 120, 120]);
});

test("spendPace nunca fica negativo", () => {
  const pace = spendPace([t({ amount: 30, type: "income", card_id: 7 }), t({ amount: 10, occurred_on: "2026-12-02" })], 2026, 12, 2);
  assert.deepEqual(pace, [0, 10]);
});

test("daysInMonth", () => {
  assert.equal(daysInMonth(2026, 12), 31);
  assert.equal(daysInMonth(2027, 2), 28);
});

test("paceComparison no mesmo dia e no mês inteiro", () => {
  assert.deepEqual(paceComparison([10, 50], [5, 20, 80], true), { diff: 30, sameDay: true, same: false });
  assert.deepEqual(paceComparison([10, 50], [5, 20, 80], false), { diff: -30, sameDay: false, same: false });
  assert.deepEqual(paceComparison([10, 20.5], [5, 20], true), { diff: 0.5, sameDay: true, same: true });
  assert.equal(paceComparison([10], null, true), null);
  assert.equal(paceComparison([10], [], true), null);
});
