// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/parcela-antiga.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyRows, isPending, toPayloadRows, dupCandidates } from "../src/lib/finance/import-rows.ts";
import { inferDueDate, markOldInstallments, findOldInstallmentDups } from "../src/lib/finance/old-installment.ts";
import { invoiceEffect } from "../src/lib/finance/reconcile.ts";

const ctx = { rules: [], history: {}, categories: [] };
const cards = [{ id: 11, name: "Cartão Teste", bank_id: null, last4: null }];
const fatura = (txs) => ({ layout: "bradesco-cartao", kind: "cartao", bank: null, holder: null, cardLast4: [], dueDate: "2027-01-08", total: null, txs });
const t = (o) => ({ installment: null, ...o });
const janela = { start: "2026-11-28", end: "2026-12-27" };

test("inferDueDate: fatura que contém a compra mais recente", () => {
  assert.equal(inferDueDate(27, 8, ["2026-11-28", "2026-12-09"]), "2027-01-08");
  assert.equal(inferDueDate(27, 8, ["2026-11-20"]), "2026-12-08");
  assert.equal(inferDueDate(5, 12, ["2026-12-15"]), "2027-01-12");
  assert.equal(inferDueDate(5, 12, ["2026-12-05"]), "2026-12-12");
  assert.equal(inferDueDate(null, 8, ["2026-12-09"]), null);
  assert.equal(inferDueDate(27, 8, []), null);
});

test("linha antes do período vira parcela antiga; dentro do período continua compra comum", () => {
  const rows = classifyRows(fatura([
    t({ id: "a", date: "2026-07-07", description: "LOJA EXEMPLO", amount: -400 }),
    t({ id: "b", date: "2026-12-07", description: "ACADEMIA EXEMPLO", amount: -130 }),
    t({ id: "c", date: "2026-07-10", description: "ESTORNO EXEMPLO", amount: 20 }),
  ]), ctx, [], cards);
  const out = markOldInstallments(rows, janela);
  assert.equal(out.find((r) => r.id === "a").kind, "old_installment");
  assert.deepEqual(out.find((r) => r.id === "a").parcel, { no: null, total: null, closingDate: "2026-12-27" });
  assert.equal(out.find((r) => r.id === "b").kind, "normal");
  assert.equal(out.find((r) => r.id === "c").kind, "normal");
  assert.equal(isPending(out.find((r) => r.id === "a")), true);
  assert.equal(dupCandidates(out).some((d) => d.id === "a"), false);
  // sem janela (cartão sem ciclo) nada muda, e a linha antiga volta a ser comum
  assert.equal(markOldInstallments(rows, null), rows);
  assert.equal(markOldInstallments(out, null).find((r) => r.id === "a").kind, "normal");
  // o que o usuário digitou fica quando a janela muda
  const typed = out.map((r) => (r.id === "a" ? { ...r, parcel: { ...r.parcel, no: 6, total: 12 } } : r));
  assert.deepEqual(markOldInstallments(typed, { start: "2026-11-28", end: "2026-12-26" }).find((r) => r.id === "a").parcel, { no: 6, total: 12, closingDate: "2026-12-26" });
});

test("Já existe: mesma loja, centavos de diferença, perto do fechamento", () => {
  const rows = markOldInstallments(classifyRows(fatura([
    t({ id: "a", date: "2026-07-07", description: "JIM.COM MARIA DE TESTE", amount: -400 }),
    t({ id: "b", date: "2026-08-09", description: "JIM.COM MARIA DE TESTE", amount: -180 }),
    t({ id: "c", date: "2026-11-09", description: "JIM.COM MARIA DE TESTE", amount: -166.09 }),
    t({ id: "d", date: "2026-10-31", description: "273 - LOJA-SC JOI", amount: -39.99 }),
    t({ id: "e", date: "2026-03-04", description: "FulanoTeste", amount: -298.95 }),
    t({ id: "f", date: "2026-10-01", description: "OUTRA LOJA", amount: -50 }),
  ]), ctx, [], cards), janela);
  const ex = (id, description, amount, occurred_on, installments = 8) => ({ id, description, amount, occurred_on, type: "expense", is_transfer: false, installments, installment_no: 2 });
  const existing = [
    ex(1, "JIM.COM MARIA DE (6/12)", 400, "2026-12-27", 12),
    ex(2, "JIM.COM MARIA DE (5/10)", 180, "2026-12-27", 10),
    ex(3, "JIM.COM MARIA DE (2/8)", 166.13, "2026-12-27"),
    ex(4, "273 - LOJA-SC J (2/2)", 40, "2026-12-27", 2),
    ex(5, "FulanoTeste (10/10)", 298.95, "2026-12-27", 10),
    ex(6, "OUTRA LOJA", 50, "2026-12-27", 1), // compra comum: não é parcela
    ex(7, "JIM.COM MARIA DE (2/8)", 166.13, "2026-06-27"), // longe do fechamento
  ];
  assert.deepEqual([...findOldInstallmentDups(rows, existing, "2026-12-27")].sort(), ["a", "b", "c", "d", "e"]);
  // cada parcela gravada cobre uma linha só
  const twice = [...rows, { ...rows[0], id: "a2" }];
  assert.equal(findOldInstallmentDups(twice, existing, "2026-12-27").has("a2"), false);
});

test("gravação: com parcela vira installment; sem, compra na data de fechamento", () => {
  const [r] = markOldInstallments(classifyRows(fatura([t({ id: "a", date: "2026-07-07", description: "LOJA EXEMPLO", amount: -400 })]), ctx, [], cards), janela);
  assert.deepEqual(toPayloadRows([r], null).rows, [{ kind: "normal", description: "LOJA EXEMPLO (parcela)", amount: 400, type: "expense", date: "2026-12-27", categoryId: null, reviewed: false }]);
  const full = { ...r, parcel: { ...r.parcel, no: 6, total: 12 } };
  assert.deepEqual(toPayloadRows([full], null).rows, [{ kind: "installment", description: "LOJA EXEMPLO", amount: 400, date: "2026-07-07", categoryId: null, reviewed: false, no: 6, total: 12 }]);
  const msg = "Confira a parcela das compras antigas: preencha parcela e total, ou deixe os dois vazios.";
  assert.equal(toPayloadRows([{ ...r, parcel: { ...r.parcel, no: 6 } }], null).error, msg);
  assert.equal(toPayloadRows([{ ...r, parcel: { ...r.parcel, no: 13, total: 12 } }], null).error, msg);
  assert.equal(toPayloadRows([{ ...r, parcel: { ...r.parcel, no: 1, total: 1 } }], null).error, msg);
});

test("conferência da fatura conta a parcela antiga", () => {
  const [r] = markOldInstallments(classifyRows(fatura([t({ id: "a", date: "2026-07-07", description: "LOJA EXEMPLO", amount: -400 })]), ctx, [], cards), janela);
  assert.equal(invoiceEffect([r], janela), 400);
});
