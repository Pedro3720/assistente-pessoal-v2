// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/fatura-centavos.test.mjs
// Fatura paga com o valor exato não pode virar "fechada" por causa da soma em ponto flutuante.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCardInvoice } from "../src/lib/finance/invoice.ts";
import { invoiceStatus } from "../src/lib/finance/invoice-status.ts";

const TODAY = "2026-12-15";
const pay = (amount, occurred_on) => ({ card_id: 1, is_card_payment: true, amount, occurred_on });
const card = (fatura_mes) => ({ id: 1, fatura_mes, cycle_end: "2026-12-03", cycle_due: "2026-12-10" });

test("0,10 + 0,20 pago com 0,30 está paga", () => {
  const total = 0.1 + 0.2; // 0.30000000000000004
  assert.equal(invoiceStatus(card(total), [pay(0.3, "2026-12-10")], TODAY).estado, "paga");
});

test("fatura somada pela buildCardInvoice e paga com o valor exato está paga", () => {
  // compras fictícias do ciclo de 04/11 a 03/12 de um cartão que fecha dia 3 e vence dia 10
  const valores = [
    ["2026-11-04", 140.34], ["2026-11-07", 351.8], ["2026-11-10", 134.33], ["2026-11-10", 43.26],
    ["2026-11-11", 46.58], ["2026-11-12", 20.41], ["2026-11-14", 98.68], ["2026-11-14", 26.53],
    ["2026-11-15", 20.69], ["2026-11-16", 42.63], ["2026-11-20", 22.05], ["2026-11-21", 244.48],
    ["2026-11-23", 46.05], ["2026-11-25", 337.66], ["2026-11-26", 120.49], ["2026-11-29", 37.54],
    ["2026-11-07", 55.9], ["2026-11-09", 21.9], ["2026-11-11", 99.9], ["2026-11-14", 549.92],
    ["2026-12-01", 159.9],
  ];
  const rows = valores.map(([occurred_on, amount], id) => ({ id, card_id: 1, is_card_payment: false, type: "expense", amount, occurred_on }));
  const inv = buildCardInvoice({ id: 1, closing_day: 3, due_day: 10, opening_invoice: 0 }, rows, rows, 2026, 12);
  assert.equal(inv.window.end, "2026-12-03");
  const st = invoiceStatus({ ...card(inv.total), cycle_end: inv.window.end }, [pay(2621.04, "2026-12-10")], TODAY);
  assert.equal(st.estado, "paga");
});

test("um centavo a menos continua fechada", () => {
  assert.equal(invoiceStatus(card(0.3), [pay(0.29, "2026-12-10")], TODAY).estado, "fechada");
});
