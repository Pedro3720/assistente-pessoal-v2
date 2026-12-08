// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/pdf-conta.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBradescoConta } from "../src/lib/parsers/pdf/bradesco-conta.ts";
import { parseInterConta, cleanInterDescription } from "../src/lib/parsers/pdf/inter-conta.ts";
import { L, BRADESCO_CONTA, INTER_CONTA } from "./fixtures/import-fixtures.mjs";

test("conta Bradesco: várias linhas, data herdada, crédito e débito pela coluna", () => {
  const st = parseBradescoConta(BRADESCO_CONTA);
  assert.equal(st.layout, "bradesco-conta");
  assert.equal(st.kind, "conta");
  assert.equal(st.holder, "MARIA TITULAR DA CONTA SILVA");
  assert.deepEqual(
    st.txs.map((t) => [t.date, t.amount, t.description]),
    [
      ["2026-11-09", 725, "PIX RECEBIDO: Fulano de Tal"],
      ["2026-11-09", -725, "PIX ENVIADO: MARIA TITULAR DA CONT"],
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

test("conta Bradesco em duas páginas: cabeçalho repetido não vira descrição, linha sem documento entra", () => {
  const lines = [
    ...L(1,
      "Nome: MARIA TITULAR@200",
      "Extrato de: Agência: 1234 | Conta: 99999-9@46 | Folha: 1/2@518",
      "Data@46 | Histórico@111 | Docto.@305 | Crédito (R$)@385 | Débito (R$)@452 | Saldo (R$)@520",
      "PIX ENVIADO@110",
      "01/11/2026@46 | 0653297@303 | 50,00@469 | 950,00@529",
      "DES: Fulano 01/11@110",
      "TARIFA BANCARIA@110",
      "5,00@481 | 945,00@529",
    ),
    ...L(2,
      "Extrato de: Agência: 1234 | Conta: 99999-9@46 | Folha: 2/2@518",
      "Data@46 | Histórico@111 | Docto.@305 | Crédito (R$)@385 | Débito (R$)@452 | Saldo (R$)@520",
      "02/11/2026@46 | RENTAB.INVEST@110 | 9937606@303 | 5,00@417 | 950,00@529",
      "Total@46 | 5,00@417 | 55,00@463 | 950,00@529",
      "SAC Bradesco@46",
    ),
  ];
  assert.deepEqual(
    parseBradescoConta(lines).txs.map((t) => [t.date, t.amount, t.description]),
    [
      ["2026-11-01", -50, "PIX ENVIADO: Fulano"],
      ["2026-11-01", -5, "TARIFA BANCARIA"],
      ["2026-11-02", 5, "RENTAB.INVEST"],
    ]
  );
});

test("conta Inter: dia com mês desconhecido não herda a data anterior", () => {
  const lines = L(1,
    "1 de Dezembro de 2026@42 | Saldo do dia:@128 | R$ 10,00@172",
    "Pix enviado: A@44 | -R$ 1,00@421 | R$ 9,00@518",
    "2 de Foo de 2026@42 | Saldo do dia:@128 | R$ 8,00@172",
    "Pix enviado: B@44 | -R$ 1,00@421 | R$ 8,00@518",
  );
  assert.deepEqual(parseInterConta(lines).txs.map((t) => t.description), ["Pix enviado: A"]);
});
