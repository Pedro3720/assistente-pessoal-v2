// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/import-plan.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { installmentDates, findDuplicateIds } from "../src/lib/finance/import-plan.ts";
import { classifyRows, defaultBankId, defaultCardId, isPending, toPayloadRows } from "../src/lib/finance/import-rows.ts";
import { CATS } from "./fixtures/import-fixtures.mjs";
import { importRowInput, importRangeInput } from "../src/lib/validation/finance.ts";

test("installmentDates: fechamento de cada fatura, ou dia 1 sem ciclo", () => {
  // fecha dia 29, vence dia 8: a fatura que vence em 08/12 fecha em 29/11
  assert.deepEqual(installmentDates({ closing_day: 29, due_day: 8 }, "2026-12-08", 9, 10), ["2026-11-29", "2026-12-29"]);
  // fecha dia 5, vence dia 12 (mesmo mês)
  assert.deepEqual(installmentDates({ closing_day: 5, due_day: 12 }, "2026-12-12", 11, 12), ["2026-12-05", "2027-01-05"]);
  assert.deepEqual(installmentDates({ closing_day: null, due_day: null }, "2026-12-12", 1, 2), ["2026-12-01", "2027-01-01"]);
});

test("findDuplicateIds: valor, tipo, 1 dia, parcela e um para um", () => {
  const existing = [
    { id: 1, amount: 26, type: "expense", occurred_on: "2026-12-02", is_transfer: false, installments: 1, installment_no: 1 },
    { id: 2, amount: 185.69, type: "expense", occurred_on: "2026-11-05", is_transfer: false, installments: 12, installment_no: 5 },
    { id: 3, amount: 725, type: "income", occurred_on: "2026-11-09", is_transfer: true, installments: 1, installment_no: 1 },
  ];
  const rows = [
    { id: "a", amount: 26, type: "expense", date: "2026-12-01", installment: null, transfer: false },
    { id: "b", amount: 26, type: "expense", date: "2026-12-01", installment: null, transfer: false },
    { id: "c", amount: 185.69, type: "expense", date: "2026-07-08", installment: { no: 5, total: 12 }, transfer: false },
    { id: "d", amount: 185.69, type: "expense", date: "2026-07-08", installment: { no: 6, total: 12 }, transfer: false },
    { id: "e", amount: 725, type: "income", date: "2026-11-09", installment: null, transfer: true },
    { id: "f", amount: 26, type: "income", date: "2026-12-02", installment: null, transfer: false },
  ];
  assert.deepEqual([...findDuplicateIds(rows, existing)].sort(), ["a", "c", "e"]);
});

const BANKS = [{ id: 10, name: "Bradesco" }, { id: 20, name: "Inter" }];
const CARDS = [
  { id: 7, name: "Visa Bradesco", bank_id: 10, last4: "1111" },
  { id: 8, name: "Inter Black", bank_id: 20, last4: null },
];
const CTX = { rules: [], history: { uberrides: [{ categoryId: 2, type: "expense", count: 3, last: "2026-11-01" }] }, categories: CATS };

test("classifyRows: conta com Pix próprio, boleto de fatura e categoria", () => {
  const st = {
    layout: "inter-conta", kind: "conta", bank: "Inter", holder: "MARIA TITULAR DA CONTA SILVA", cardLast4: [], dueDate: null, total: null,
    txs: [
      { id: "a", date: "2026-12-01", description: "Pix recebido: MARIA TITULAR DA CONTA SILVA", amount: 500, installment: null },
      { id: "b", date: "2026-12-04", description: "Pagamento de Titulo: BANCO BRADESCO S.A.", amount: -1330.28, installment: null },
      { id: "c", date: "2026-12-05", description: "Pix enviado: Fulano", amount: -25.25, installment: null },
      { id: "d", date: "2026-12-05", description: "Compra DL *UberRides", amount: -9, installment: null },
    ],
  };
  const rows = classifyRows(st, CTX, BANKS, CARDS);
  assert.deepEqual(rows.map((r) => [r.kind, r.type, r.amount, r.cardId, r.categoryId, r.source]), [
    ["transfer", "income", 500, null, null, "none"],
    ["card_payment", "expense", 1330.28, 7, null, "none"],
    ["normal", "expense", 25.25, null, null, "none"],
    ["normal", "expense", 9, null, 2, "keyword"],
  ]);
  assert.equal(defaultBankId(st, BANKS), 20);
});

test("classifyRows: fatura com pagamento anterior fora e parcela", () => {
  const st = {
    layout: "bradesco-cartao", kind: "cartao", bank: "Bradesco", holder: null, cardLast4: ["9999", "1111"], dueDate: "2026-12-08", total: 300,
    txs: [
      { id: "a", date: "2026-11-06", description: "PAG BOLETO BANCARIO", amount: 1225.59, installment: null },
      { id: "b", date: "2026-03-04", description: "LOJA EXEMPLO", amount: -298.95, installment: { no: 9, total: 10 } },
      { id: "c", date: "2026-11-05", description: "DL *UberRides", amount: -1.05, installment: null },
      { id: "d", date: "2026-11-06", description: "ESTORNO LOJA", amount: 10, installment: null },
    ],
  };
  const rows = classifyRows(st, CTX, BANKS, CARDS);
  assert.deepEqual(rows.map((r) => [r.kind, r.skip, r.source]), [
    ["invoice_payment", true, "none"],
    ["installment", false, "none"],
    ["normal", false, "history"],
    ["normal", false, "none"],
  ]);
  assert.equal(defaultCardId(st, CARDS, BANKS), 7);
  assert.equal(isPending(rows[1]), true);
  assert.equal(isPending(rows[2]), false);
});

test("toPayloadRows monta o envio e cobra o que falta escolher", () => {
  const base = { date: "2026-12-01", description: "X", amount: 10, type: "expense", installment: null, categoryId: null, source: "none", otherBankId: null, cardId: null, skip: false, duplicate: false };
  const ok = toPayloadRows([
    { ...base, id: "1", kind: "normal", categoryId: 3, source: "manual" },
    { ...base, id: "2", kind: "installment", installment: { no: 2, total: 3 } },
    { ...base, id: "3", kind: "transfer" },
    { ...base, id: "4", kind: "card_payment", cardId: 7 },
    { ...base, id: "5", kind: "invoice_payment", skip: true },
    { ...base, id: "6", kind: "normal", skip: true },
  ], 20);
  assert.equal(ok.error, null);
  assert.deepEqual(ok.rows, [
    { kind: "normal", description: "X", amount: 10, type: "expense", date: "2026-12-01", categoryId: 3, reviewed: true },
    { kind: "installment", description: "X", amount: 10, date: "2026-12-01", categoryId: null, reviewed: false, no: 2, total: 3 },
    { kind: "transfer", amount: 10, date: "2026-12-01", direction: "out", otherBankId: 20 },
    { kind: "card_payment", description: "X", amount: 10, date: "2026-12-01", cardId: 7 },
  ]);
  assert.equal(toPayloadRows([{ ...base, id: "3", kind: "transfer" }], null).error, "Escolha a outra conta das transferências.");
  assert.equal(toPayloadRows([{ ...base, id: "4", kind: "card_payment" }], null).error, "Escolha o cartão dos pagamentos de fatura.");
});

test("findDuplicateIds casa primeiro o mais próximo e não mistura transferência com comum", () => {
  const ex = (id, occurred_on, is_transfer = false) => ({ id, amount: 50, type: "expense", occurred_on, is_transfer, installments: 1, installment_no: 1 });
  const row = (id, date, transfer = false) => ({ id, amount: 50, type: "expense", date, installment: null, transfer });
  // a linha do mesmo dia fica com a transação gravada; a do dia seguinte é nova
  assert.deepEqual([...findDuplicateIds([row("a", "2026-12-02"), row("b", "2026-12-01")], [ex(1, "2026-12-01")])], ["b"]);
  // corrente: "b" só casa com 1, "a" casa com 1 ou 2; as duas são duplicadas
  assert.deepEqual(
    [...findDuplicateIds([row("a", "2026-12-03"), row("b", "2026-12-01")], [ex(1, "2026-12-02"), ex(2, "2026-12-04")])].sort(),
    ["a", "b"]
  );
  // Pix comum não é a mesma coisa que uma ponta de transferência própria
  assert.equal(findDuplicateIds([row("a", "2026-12-01")], [ex(1, "2026-12-01", true)]).size, 0);
});

test("toPayloadRows: sem categoria nunca vai como revisado", () => {
  const r = { id: "1", date: "2026-12-01", description: "LOJA", amount: 10, type: "expense", kind: "normal", installment: null, categoryId: null, source: "manual", otherBankId: null, cardId: null, skip: false, duplicate: false };
  assert.equal(toPayloadRows([r], null).rows[0].reviewed, false);
  assert.equal(toPayloadRows([{ ...r, categoryId: 1 }], null).rows[0].reviewed, true);
});

test("importRowInput recusa data impossível, parcela além do total e centavo quebrado", () => {
  const ok = { kind: "installment", description: "LOJA", amount: 10, date: "2026-12-01", categoryId: null, reviewed: false, no: 2, total: 3 };
  assert.equal(importRowInput.safeParse(ok).success, true);
  assert.equal(importRowInput.safeParse({ ...ok, date: "2026-02-31" }).success, false);
  assert.equal(importRowInput.safeParse({ ...ok, no: 4 }).success, false);
  assert.equal(importRowInput.safeParse({ ...ok, amount: 10.005 }).success, false);
  assert.equal(importRowInput.safeParse({ ...ok, amount: 134254770.55 }).success, true);
  assert.equal(importRowInput.safeParse({ ...ok, amount: 0.1 + 0.2 }).success, false);
  assert.equal(importRangeInput.safeParse({ bankId: 1, cardId: null, from: "2026-12-05", to: "2026-12-01" }).success, false);
});

test("destino padrão: PDF de banco sem conta ou cartão dele fica sem escolha", () => {
  const st = { layout: "bradesco-conta", kind: "conta", bank: "Bradesco", holder: null, cardLast4: ["9999"], dueDate: null, total: null, txs: [] };
  assert.equal(defaultBankId(st, [{ id: 1, name: "Inter" }]), null);
  assert.equal(defaultCardId(st, [{ id: 5, name: "Cartão Inter", bank_id: 1, last4: "1111" }], [{ id: 1, name: "Inter" }]), null);
  assert.equal(defaultBankId({ ...st, bank: null }, [{ id: 1, name: "Inter" }]), 1);
});

test("findDuplicateIds: parcela com centavo de arredondamento, na data da fatura, e comum não casa com parcela", () => {
  const ex = (id, amount, occurred_on, installments = 1, installment_no = 1) => ({ id, amount, type: "expense", occurred_on, is_transfer: false, installments, installment_no });
  const parc = (id, amount, no, total, expectedDate) => ({ id, amount, type: "expense", date: "2026-03-15", installment: { no, total }, transfer: false, expectedDate });
  // 1000 em 3x: gravada 333,34 (copiada da 1/3), lida 333,33 na fatura seguinte
  assert.deepEqual([...findDuplicateIds([parc("a", 333.33, 2, 3, "2026-12-29")], [ex(1, 333.34, "2026-12-29", 3, 2)])], ["a"]);
  // mesma parcela e valor, mas gravada meses longe da data desta fatura: outra compra
  assert.equal(findDuplicateIds([parc("a", 50, 2, 3, "2026-12-29")], [ex(1, 50, "2026-06-29", 3, 2)]).size, 0);
  // parcela lançada à mão fica no dia 1 do mês: ainda conta
  assert.deepEqual([...findDuplicateIds([parc("a", 50, 2, 3, "2026-12-29")], [ex(1, 50, "2027-01-01", 3, 2)])], ["a"]);
  // compra à vista de mesmo valor não "rouba" a parcela gravada
  const comum = { id: "b", amount: 50, type: "expense", date: "2026-12-29", installment: null, transfer: false };
  assert.equal(findDuplicateIds([comum], [ex(1, 50, "2026-12-29", 3, 2)]).size, 0);
});

test("classifyRows: estorno na fatura pega a categoria de despesa da compra", () => {
  const ctx = { rules: [], history: { "loja exemplo": [{ categoryId: 3, type: "expense", count: 2, last: "2026-11-01" }] }, categories: CATS };
  const st = {
    layout: "inter-cartao", kind: "cartao", bank: "Inter", holder: null, cardLast4: [], dueDate: "2026-12-08", total: 20,
    txs: [
      { id: "a", date: "2026-11-05", description: "LOJA EXEMPLO", amount: -50, installment: null },
      { id: "b", date: "2026-11-09", description: "ESTORNO LOJA EXEMPLO", amount: 30, installment: null },
    ],
  };
  const rows = classifyRows(st, ctx, BANKS, CARDS);
  assert.deepEqual(rows.map((r) => [r.kind, r.type, r.categoryId, r.source]), [
    ["normal", "expense", 3, "history"],
    ["normal", "income", 3, "history"],
  ]);
  assert.equal(isPending(rows[1]), false);
});
