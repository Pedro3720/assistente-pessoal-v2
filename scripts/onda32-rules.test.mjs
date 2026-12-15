// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/onda32-rules.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyRows, cardSideCandidates, isPending, toPayloadRows } from "../src/lib/finance/import-rows.ts";
import { findDuplicateIds } from "../src/lib/finance/import-plan.ts";
import { importRowInput } from "../src/lib/validation/finance.ts";

const ctx = { rules: [], history: {}, categories: [{ id: 4, name: "Lazer", kind: "expense" }] };
const banks = [{ id: 1, name: "Inter" }, { id: 2, name: "Bradesco" }];
const cards = [{ id: 10, name: "Cartão Inter", bank_id: 1, last4: null }, { id: 11, name: "Cartão Bradesco", bank_id: 2, last4: "1234" }];
const conta = (txs) => ({ layout: "inter-conta", kind: "conta", bank: "Inter", holder: "MARIA TESTE", cardLast4: [], dueDate: null, total: null, txs });
const t = (o) => ({ installment: null, ...o });
const credito = (id, date) => t({ id, date, description: "Crédito liberado Pix No Crédito", amount: 50, cardCash: true });

test("Pix no crédito com Pix de saída no mesmo dia: um gasto só, no cartão", () => {
  const rows = classifyRows(conta([t({ id: "a", date: "2026-12-13", description: "Pix enviado Joao Teste", amount: -50 }), credito("b", "2026-12-13")]), ctx, banks, cards);
  assert.equal(rows.length, 1);
  const [r] = rows;
  assert.equal(r.id, "a");
  assert.equal(r.kind, "card_expense");
  assert.equal(r.cardId, 10);
  assert.equal(r.pixCredit, true);
  assert.equal(r.type, "expense");
  assert.equal(isPending(r), true);
  assert.deepEqual(toPayloadRows([r], null).rows, [{ kind: "card_expense", description: "Pix enviado Joao Teste", amount: 50, date: "2026-12-13", categoryId: null, reviewed: false, cardId: 10 }]);
  assert.equal(toPayloadRows([{ ...r, cardId: null }], null).error, "Escolha o cartão do Pix no crédito.");
});

test("Pix de saída no dia seguinte também forma o par", () => {
  const rows = classifyRows(conta([credito("b", "2026-12-13"), t({ id: "a", date: "2026-12-14", description: "Pix enviado Joao Teste", amount: -50 })]), ctx, banks, cards);
  assert.deepEqual(rows.map((r) => [r.id, r.kind]), [["a", "card_expense"]]);
});

test("sem saída de mesmo valor: continua transferência do cartão para a conta", () => {
  const rows = classifyRows(conta([credito("b", "2026-12-13"), t({ id: "a", date: "2026-12-13", description: "Pix enviado Joao Teste", amount: -40 })]), ctx, banks, cards);
  assert.deepEqual(rows.map((r) => [r.id, r.kind]), [["b", "card_cash"], ["a", "normal"]]);
});

test("duas saídas de mesmo valor: só uma vai para o cartão", () => {
  const rows = classifyRows(
    conta([credito("b", "2026-12-13"), t({ id: "a", date: "2026-12-13", description: "Pix enviado Joao Teste", amount: -50 }), t({ id: "c", date: "2026-12-13", description: "Pix enviado Ana Teste", amount: -50 })]),
    ctx, banks, cards
  );
  assert.deepEqual(rows.map((r) => [r.id, r.kind]), [["a", "card_expense"], ["c", "normal"]]);
});

test("pagamento de fatura não forma par com o Pix no crédito", () => {
  const rows = classifyRows(conta([credito("b", "2026-12-13"), t({ id: "a", date: "2026-12-13", description: "Pagamento efetuado Pagamento Fatura - MARIA TESTE", amount: -50 })]), ctx, banks, cards);
  assert.deepEqual(rows.map((r) => [r.id, r.kind]), [["b", "card_cash"], ["a", "card_payment"]]);
});

test("Pix no crédito na fatura: gasto comum no cartão, com o selo", () => {
  const st = { layout: "inter-cartao", kind: "cartao", bank: "Inter", holder: null, cardLast4: [], dueDate: "2027-01-12", total: null, txs: [t({ id: "a", date: "2026-12-13", description: "PIX CREDITO", amount: -50, cardCash: true })] };
  const [r] = classifyRows(st, ctx, banks, cards);
  assert.equal(r.kind, "normal");
  assert.equal(r.type, "expense");
  assert.equal(r.pixCredit, true);
  assert.equal(isPending(r), true);
});

test("pagamento de fatura escolhe o cartão do banco do extrato", () => {
  const [r] = classifyRows(conta([t({ id: "a", date: "2026-12-12", description: "Pagamento efetuado Pagamento Fatura - MARIA TESTE", amount: -262.64 })]), ctx, banks, cards);
  assert.equal(r.kind, "card_payment");
  assert.equal(r.cardId, 10);
  const semBanco = classifyRows({ ...conta([t({ id: "a", date: "2026-12-12", description: "Pagamento Fatura", amount: -10 })]), bank: null }, ctx, banks, [cards[0]]);
  assert.equal(semBanco[0].cardId, null, "extrato sem banco não chuta o cartão");
});

test("cardSideCandidates: o que vai para o cartão é conferido como gasto comum", () => {
  const rows = classifyRows(conta([t({ id: "a", date: "2026-12-13", description: "Pix enviado Joao Teste", amount: -50 }), credito("b", "2026-12-13"), credito("c", "2026-12-20")]), ctx, banks, cards);
  const cand = cardSideCandidates(rows);
  assert.deepEqual(cand.map((c) => [c.id, c.type, c.transfer]), [["a", "expense", false], ["c", "expense", false]]);
  const existing = [{ id: 9, amount: 50, type: "expense", occurred_on: "2026-12-13", is_transfer: false, installments: 1, installment_no: 1 }];
  assert.deepEqual([...findDuplicateIds(cand, existing)], ["a"]);
});

test("validação: card_expense exige cartão", () => {
  const ok = { kind: "card_expense", description: "Pix enviado Joao Teste", amount: 50, date: "2026-12-13", categoryId: null, reviewed: false, cardId: 10 };
  assert.equal(importRowInput.safeParse(ok).success, true);
  assert.equal(importRowInput.safeParse({ ...ok, cardId: null }).success, false);
});
