// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/claude-rules.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyRows, cycleChange, dupCandidates, isPending, toPayloadRows } from "../src/lib/finance/import-rows.ts";
import { findDuplicateIds, findNearDuplicates } from "../src/lib/finance/import-plan.ts";
import { importRowInput, importStatementInput } from "../src/lib/validation/finance.ts";

const ctx = { rules: [], history: {}, categories: [{ id: 7, name: "Transporte", kind: "expense" }, { id: 8, name: "Saúde", kind: "expense" }] };
const banks = [{ id: 1, name: "Inter" }, { id: 2, name: "Bradesco" }];
const cards = [{ id: 10, name: "Cartão Inter", bank_id: 1, last4: null }];
const st = (kind, txs, extra = {}) => ({ layout: kind === "cartao" ? "inter-cartao" : "inter-conta", kind, bank: "Inter", holder: "MARIA TESTE", cardLast4: [], dueDate: kind === "cartao" ? "2027-01-12" : null, total: null, txs, ...extra });
const t = (o) => ({ installment: null, ...o });

test("Pix no crédito na conta: card_cash apontando para o cartão do banco", () => {
  const [r] = classifyRows(st("conta", [t({ id: "a", date: "2026-12-13", description: "Crédito liberado Pix No Crédito", amount: 50, cardCash: true })]), ctx, banks, cards);
  assert.equal(r.kind, "card_cash");
  assert.equal(r.cardId, 10);
  assert.equal(isPending(r), false);
  const out = toPayloadRows([r], null);
  assert.deepEqual(out.rows, [{ kind: "card_cash", amount: 50, date: "2026-12-13", cardId: 10, bankId: null }]);
});

test("Pix no crédito na fatura: card_cash apontando para a conta do banco", () => {
  const [r] = classifyRows(st("cartao", [t({ id: "a", date: "2026-12-13", description: "PIX CREDITO", amount: -50, cardCash: true })]), ctx, banks, cards);
  assert.equal(r.kind, "card_cash");
  assert.equal(r.otherBankId, 1);
  assert.deepEqual(toPayloadRows([r], null).rows, [{ kind: "card_cash", amount: 50, date: "2026-12-13", cardId: null, bankId: 1 }]);
  assert.equal(toPayloadRows([{ ...r, otherBankId: null }], null).error, "Escolha a conta dos Pix no crédito.");
});

test("card_cash conta como transferência no Já existe", () => {
  const [r] = classifyRows(st("conta", [t({ id: "a", date: "2026-12-13", description: "Pix No Crédito", amount: 50, cardCash: true })]), ctx, banks, cards);
  const existing = [{ id: 1, amount: 50, type: "income", occurred_on: "2026-12-13", is_transfer: true, installments: 1, installment_no: 1 }];
  assert.deepEqual([...findDuplicateIds(dupCandidates([r]), existing)], ["a"]);
});

test("pendente e categoria do banco", () => {
  const [r] = classifyRows(st("cartao", [t({ id: "a", date: "2026-12-14", description: "Uber UBER * PENDING", amount: -9.43, pending: true, bankCategory: "transporte" })]), ctx, banks, cards);
  assert.equal(r.pending, true);
  assert.equal(r.categoryId, 7);
  assert.equal(r.source, "keyword");
  const [s] = classifyRows(st("cartao", [t({ id: "b", date: "2026-12-14", description: "Loja sem nome", amount: -5, bankCategory: "Outros" })]), ctx, banks, cards);
  assert.equal(s.categoryId, null, "categoria do banco sem par fica sem sugestão");
});

test("fatura sem vencimento: parcela entra como compra comum com (n/t) na descrição", () => {
  const [r] = classifyRows(st("cartao", [t({ id: "a", date: "2026-11-05", description: "Loja X", amount: -60, installment: { no: 2, total: 6 } })], { dueDate: null }), ctx, banks, cards);
  assert.equal(r.kind, "normal");
  assert.equal(r.installment, null);
  assert.equal(r.description, "Loja X (2/6)");
});

test("findNearDuplicates: mesma loja, 2 dias, até 10%", () => {
  const rows = [
    { id: "a", amount: 9.43, type: "expense", date: "2026-12-14", description: "Uber UBER * PENDING" },
    { id: "b", amount: 30, type: "expense", date: "2026-12-14", description: "Uber UBER * PENDING" },
    { id: "c", amount: 9.43, type: "expense", date: "2026-12-14", description: "Padaria Boa" },
  ];
  const existing = [{ id: 5, amount: 10.1, type: "expense", occurred_on: "2026-12-15", is_transfer: false, installments: 1, installment_no: 1, description: "UBER UBER" }];
  const near = findNearDuplicates(rows, existing, new Set());
  assert.deepEqual([...near], [["a", 10.1]]);
  assert.equal(findNearDuplicates(rows, existing, new Set(["a"])).size, 0, "linha já marcada Já existe não entra");
});

test("cycleChange", () => {
  assert.deepEqual(cycleChange({ closing_day: null, due_day: null }, { closingDay: 5, dueDay: 12 }), { closingDay: 5, dueDay: 12, checked: true });
  assert.deepEqual(cycleChange({ closing_day: 4, due_day: 12 }, { closingDay: 5, dueDay: 12 }), { closingDay: 5, dueDay: 12, checked: false });
  assert.equal(cycleChange({ closing_day: 5, due_day: 12 }, { closingDay: 5, dueDay: 12 }), null);
  assert.equal(cycleChange({ closing_day: null, due_day: null }, null), null);
});

test("validação: card_cash e cardCycle", () => {
  assert.equal(importRowInput.safeParse({ kind: "card_cash", amount: 50, date: "2026-12-13", cardId: 10, bankId: null }).success, true);
  assert.equal(importRowInput.safeParse({ kind: "card_cash", amount: 50, date: "2026-12-13", cardId: null, bankId: null }).success, false);
  assert.equal(importRowInput.safeParse({ kind: "card_cash", amount: 50, date: "2026-12-13", cardId: 10, bankId: 1 }).success, false);
  const base = { bankId: null, cardId: 10, dueDate: "2027-01-12", rows: [{ kind: "normal", description: "X", amount: 1, type: "expense", date: "2026-12-01", categoryId: null, reviewed: false }] };
  assert.equal(importStatementInput.safeParse({ ...base, cardCycle: { closingDay: 5, dueDay: 12 } }).success, true);
  assert.equal(importStatementInput.safeParse({ ...base, cardCycle: { closingDay: 0, dueDay: 12 } }).success, false);
  assert.equal(importStatementInput.safeParse(base).success, true);
});
