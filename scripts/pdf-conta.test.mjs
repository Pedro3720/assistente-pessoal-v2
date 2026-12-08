// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/pdf-conta.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBradescoConta } from "../src/lib/parsers/pdf/bradesco-conta.ts";
import { parseInterConta, cleanInterDescription } from "../src/lib/parsers/pdf/inter-conta.ts";
import { BRADESCO_CONTA, INTER_CONTA } from "./fixtures/import-fixtures.mjs";

test("conta Bradesco: várias linhas, data herdada, crédito e débito pela coluna", () => {
  const st = parseBradescoConta(BRADESCO_CONTA);
  assert.equal(st.layout, "bradesco-conta");
  assert.equal(st.kind, "conta");
  assert.equal(st.holder, "MARIA TITULAR DA CONTA SILVA");
  assert.deepEqual(
    st.txs.map((t) => [t.date, t.amount, t.description]),
    [
      ["2026-11-09", 725, "PIX RECEBIDO: Fulano de Tal"],
      ["2026-11-09", -725, "PIX ENVIADO: MARIA TITULAR DA CO"],
      ["2026-11-23", -2310.68, "PAGTO ELETRON COBRANCA: ADMINISTRADORA EXEMPLO"],
      ["2026-11-23", -1235, "PIX ENVIADO: Beltrano Souza"],
      ["2026-11-26", 0.01, "RENTAB.INVEST FACILCRED*"],
    ]
  );
});

test("conta Inter: data pelo cabeçalho do dia, sinal pelo -R$, saldo ignorado", () => {
  const st = parseInterConta(INTER_CONTA);
  assert.equal(st.layout, "inter-conta");
  assert.equal(st.holder, "MARIA TITULAR DA CONTA SILVA");
  assert.deepEqual(
    st.txs.map((t) => [t.date, t.amount, t.description]),
    [
      ["2026-12-01", -26, "Pix enviado: Fulano de Tal"],
      ["2026-12-04", -1330.28, "Pagamento de Titulo: BANCO BRADESCO S.A."],
      ["2026-12-04", 2246, "Pix recebido: EMPRESA EXEMPLO"],
    ]
  );
  assert.equal(cleanInterDescription('Pix enviado: "Cp :123-Ana"'), "Pix enviado: Ana");
});
