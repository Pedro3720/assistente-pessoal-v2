// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/reconcile.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { balanceEffect, compareReconcile, invoiceEffect, invoiceWindowFor, latestBalance } from "../src/lib/finance/reconcile.ts";

const row = (o) => ({ id: o.id ?? "x", date: "2026-12-13", description: "X", amount: 10, type: "expense", kind: "normal", installment: null, categoryId: null, source: "none", otherBankId: null, cardId: null, skip: false, duplicate: false, pending: false, nearDup: null, pixCredit: false, ...o });

test("compareReconcile: confere até 1 centavo, falta e sobra", () => {
  assert.deepEqual(compareReconcile(15.51, 15.51), { status: "ok", bank: 15.51, zenite: 15.51, diff: 0 });
  assert.equal(compareReconcile(15.51, 15.5).status, "ok");
  assert.deepEqual(compareReconcile(844.86, 138.07), { status: "missing", bank: 844.86, zenite: 138.07, diff: 706.79 });
  assert.deepEqual(compareReconcile(100, 130), { status: "extra", bank: 100, zenite: 130, diff: 30 });
});

test("invoiceWindowFor: fecha 5 e vence 12", () => {
  assert.deepEqual(invoiceWindowFor(5, 12, "2027-01-12"), { start: "2026-12-06", end: "2027-01-05" });
  assert.equal(invoiceWindowFor(null, 12, "2027-01-12"), null);
});

test("invoiceEffect: compras na janela somam, crédito abate, desmarcadas e pagamento anterior ficam de fora", () => {
  const w = { start: "2026-12-06", end: "2027-01-05" };
  const rows = [
    row({ id: "a", amount: 60.99 }),
    row({ id: "b", amount: 9.43, skip: true }),
    row({ id: "c", amount: 5, type: "income" }),
    row({ id: "d", amount: 100, date: "2026-12-01" }),
    row({ id: "e", amount: 30, date: "2026-11-05", kind: "installment", installment: { no: 2, total: 6 } }),
    row({ id: "f", amount: 500, type: "income", kind: "invoice_payment", skip: true }),
  ];
  assert.equal(invoiceEffect(rows, w), 85.99);
});

test("balanceEffect: até o dia, o que vai para o cartão não mexe na conta", () => {
  const rows = [
    row({ id: "a", amount: 200, type: "income", date: "2026-12-12" }),
    row({ id: "b", amount: 262.64, kind: "card_payment", date: "2026-12-12" }),
    row({ id: "c", amount: 50, kind: "card_expense", date: "2026-12-13" }),
    row({ id: "d", amount: 25, date: "2026-12-14" }),
    row({ id: "e", amount: 7, date: "2026-12-13", skip: true }),
  ];
  assert.equal(balanceEffect(rows, "2026-12-13"), -62.64);
});

test("latestBalance: o saldo do dia mais recente", () => {
  assert.deepEqual(latestBalance([{ date: "2026-12-12", balance: 15.51 }, { date: "2026-12-13", balance: 20 }]), { date: "2026-12-13", balance: 20 });
  assert.equal(latestBalance([]), null);
  assert.equal(latestBalance(undefined), null);
});
