// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/claude-reading.test.mjs
// Dados inventados (nunca dados reais do dono).
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseReading } from "../src/lib/parsers/claude/reading.ts";

const TODAY = "2026-12-15";
const tx = (o) => ({ parcela: null, pendente: false, categoria_banco: null, tipo: null, ...o });
const wrap = (blocos) => JSON.stringify({ zenite: 1, blocos });
const FENCE = "`".repeat(3);

test("aceita cercas de código e texto em volta", () => {
  const body = wrap([{ tela: "inter-conta", final_cartao: null, titular: "MARIA TESTE", fatura: null, saldos: [], lancamentos: [tx({ data: "13/12/2026", descricao: "Pix enviado Joao", valor: -50 })] }]);
  const [st] = parseReading("Aqui está:\n```json\n" + body + "\n```\nPronto.", TODAY);
  assert.equal(st.layout, "inter-conta");
  assert.equal(st.kind, "conta");
  assert.equal(st.bank, "Inter");
  assert.equal(st.holder, "MARIA TESTE");
  assert.deepEqual(st.txs.map((t) => [t.date, t.amount, t.description]), [["2026-12-13", -50, "Pix enviado Joao"]]);
});

test("data sem ano: o ano mais recente que não passa de amanhã", () => {
  const [st] = parseReading(wrap([{ tela: "bradesco-conta", final_cartao: null, titular: null, fatura: null, saldos: [], lancamentos: [
    tx({ data: "30/11", descricao: "Pix recebido", valor: 10 }),
    tx({ data: "16/12", descricao: "Amanha", valor: -1 }),
    tx({ data: "20/12", descricao: "Ano passado", valor: -2 }),
  ] }]), TODAY);
  assert.deepEqual(st.txs.map((t) => t.date), ["2026-11-30", "2026-12-16", "2025-12-20"]);
});

test("cartão: vencimento depois da compra mais nova, ciclo, pendente, parcela, Pix no crédito", () => {
  const [st] = parseReading(wrap([{ tela: "inter-cartao", final_cartao: "1234", titular: "MARIA TESTE",
    fatura: { vencimento: "12/01", melhor_dia: "06/01", total: 100.5 }, saldos: [],
    lancamentos: [
      tx({ data: "14/12", descricao: "Uber UBER * PENDING", valor: -9.43, pendente: true, categoria_banco: "Transporte" }),
      tx({ data: "05/11", descricao: "Loja X", valor: -60, parcela: "2/6" }),
      tx({ data: "13/12", descricao: "PIX CREDITO", valor: -50, tipo: "pix_credito" }),
      tx({ data: "13/12", descricao: "SALDO ANTERIOR", valor: -999 }),
    ] }]), TODAY);
  assert.equal(st.kind, "cartao");
  assert.deepEqual(st.cardLast4, ["1234"]);
  assert.equal(st.dueDate, "2027-01-12");
  assert.deepEqual(st.cycle, { closingDay: 5, dueDay: 12 });
  assert.equal(st.total, 100.5);
  assert.equal(st.txs.length, 3, "SALDO ANTERIOR fica de fora");
  assert.equal(st.txs[0].pending, true);
  assert.equal(st.txs[0].bankCategory, "Transporte");
  assert.deepEqual(st.txs[1].installment, { no: 2, total: 6 });
  assert.equal(st.txs[2].cardCash, true);
});

test("melhor dia 01: fechamento no último dia (31)", () => {
  const [st] = parseReading(wrap([{ tela: "bradesco-cartao", final_cartao: null, titular: null,
    fatura: { vencimento: "10/01", melhor_dia: "01/01", total: null }, saldos: [],
    lancamentos: [tx({ data: "09/12", descricao: "Loja", valor: -5 })] }]), TODAY);
  assert.deepEqual(st.cycle, { closingDay: 31, dueDay: 10 });
});

test("vários blocos e ids únicos", () => {
  const b = (tela) => ({ tela, final_cartao: null, titular: null, fatura: null, saldos: [{ data: "13/12", saldo: 15.51 }], lancamentos: [tx({ data: "13/12", descricao: "A", valor: -1 })] });
  const out = parseReading(wrap([b("inter-conta"), b("bradesco-conta")]), TODAY);
  assert.equal(out.length, 2);
  assert.equal(out[1].bank, "Bradesco");
  assert.notEqual(out[0].txs[0].id, out[1].txs[0].id);
  assert.deepEqual(out[0].balances, [{ date: "2026-12-13", balance: 15.51 }]);
});

test("erros com o lugar do problema", () => {
  assert.throws(() => parseReading("oi", TODAY), /não é uma leitura do Claude/);
  assert.throws(() => parseReading(JSON.stringify({ zenite: 2, blocos: [] }), TODAY), /não é uma leitura do Claude/);
  const bad = wrap([{ tela: "inter-conta", final_cartao: null, titular: null, fatura: null, saldos: [], lancamentos: [tx({ data: "31/02/2026", descricao: "X", valor: -1 })] }]);
  assert.throws(() => parseReading(bad, TODAY), /bloco 1, lançamento 1/);
  const zero = wrap([{ tela: "inter-conta", final_cartao: null, titular: null, fatura: null, saldos: [], lancamentos: [tx({ data: "01/12", descricao: "X", valor: 0 })] }]);
  assert.throws(() => parseReading(zero, TODAY), /bloco 1, lançamento 1/);
  assert.throws(() => parseReading(wrap([]), TODAY), /nenhum bloco/i);
});
