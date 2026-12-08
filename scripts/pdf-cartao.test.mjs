// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/pdf-cartao.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseStatementLines, UNKNOWN_FORMAT } from "../src/lib/parsers/pdf/detect.ts";
import { parseBradescoCartao, splitTrailingInstallment } from "../src/lib/parsers/pdf/bradesco-cartao.ts";
import { parseInterCartao } from "../src/lib/parsers/pdf/inter-cartao.ts";
import { L, BRADESCO_CONTA, INTER_CONTA, BRADESCO_CARTAO, INTER_CARTAO } from "./fixtures/import-fixtures.mjs";

test("fatura Bradesco: ano pelo vencimento, parcela separada e grudada, crédito marcado", () => {
  const st = parseStatementLines(BRADESCO_CARTAO);
  assert.equal(st.layout, "bradesco-cartao");
  assert.equal(st.kind, "cartao");
  assert.equal(st.dueDate, "2027-01-08");
  assert.equal(st.total, 517.15);
  assert.deepEqual(st.cardLast4, ["1111", "2222"]);
  assert.equal(st.holder, "MARIA TITULAR");
  assert.deepEqual(
    st.txs.map((t) => [t.date, t.amount, t.description, t.installment]),
    [
      ["2026-12-06", 1225.59, "PAG BOLETO BANCARIO", null],
      ["2026-03-04", -298.95, "LOJA EXEMPLO", { no: 9, total: 10 }],
      ["2026-12-31", -65, "CEA MODAS 0247 RIO G", { no: 1, total: 2 }],
      ["2027-01-02", -7.2, "99", null],
      ["2026-10-01", -146, "LOJA DOIS", { no: 2, total: 6 }],
    ]
  );
  assert.deepEqual(splitTrailingInstallment("LOJA 13/12"), { description: "LOJA 13/12", installment: null });
});

test("fatura Inter: só Despesas da fatura, parcela entre parênteses, + R$ é crédito", () => {
  const st = parseStatementLines(INTER_CARTAO);
  assert.equal(st.layout, "inter-cartao");
  assert.equal(st.dueDate, "2026-12-12");
  assert.equal(st.total, 382.89);
  assert.deepEqual(st.cardLast4, ["1111", "2222"]);
  assert.equal(st.holder, "MARIA TITULAR DA SILVA");
  assert.deepEqual(
    st.txs.map((t) => [t.date, t.amount, t.description, t.installment]),
    [
      ["2026-07-08", -185.69, "LOJA EXEMPLO", { no: 5, total: 12 }],
      ["2026-11-11", 1798.92, "PAGAMENTO ON LINE", null],
      ["2026-11-05", -5.32, "DL *UberRides", null],
      ["2026-12-01", -191.88, "IFD*IFOOD CLUB", null],
    ]
  );
});

test("detect escolhe o modelo certo e recusa o desconhecido", () => {
  assert.equal(parseStatementLines(BRADESCO_CONTA).layout, "bradesco-conta");
  assert.equal(parseStatementLines(INTER_CONTA).layout, "inter-conta");
  assert.equal(parseStatementLines(BRADESCO_CARTAO).layout, "bradesco-cartao");
  assert.equal(parseStatementLines(INTER_CARTAO).layout, "inter-cartao");
  assert.throws(() => parseStatementLines(L(1, "Banco Qualquer@10", "Extrato@10")), { message: UNKNOWN_FORMAT });
});

test("fatura Bradesco: parcela longa volta mais de um ano e número no fim não vira parcela", () => {
  const st = parseBradescoCartao([
    ...BRADESCO_CARTAO,
    ...L(2,
      "04/01@45 | LOJA LONGA 13/18@67 | JOINVILLE@205 | 50,00@326",
      "05/01@45 | LOJA 2012/12@67 | JOINVILLE@205 | 10,00@326",
    ),
  ]);
  const [longa, numero] = st.txs.slice(-2);
  assert.deepEqual([longa.date, longa.installment], ["2026-01-04", { no: 13, total: 18 }]);
  assert.deepEqual([numero.date, numero.description, numero.installment], ["2027-01-05", "LOJA 2012/12", null]);
});

test("fatura Inter: + num pedaço separado é crédito e parcela inválida é ignorada", () => {
  const lines = INTER_CARTAO.map((l) => l);
  const at = lines.findIndex((l) => l.cells[0]?.s === "Total CARTÃO");
  lines.splice(at, 0, ...L(3,
    "12 de nov. 2026@24 | ESTORNO LOJA@77 | -@300 | +@380 | R$ 20,00@392",
    "13 de nov. 2026@24 | LOJA X@77 | (Parcela 03 de 02)@138 | -@300 | R$ 7,00@392",
  ));
  const novos = parseInterCartao(lines).txs.filter((t) => t.date === "2026-11-12" || t.date === "2026-11-13");
  assert.deepEqual(novos.map((t) => [t.amount, t.description, t.installment]), [
    [20, "ESTORNO LOJA", null],
    [-7, "LOJA X", null],
  ]);
});
