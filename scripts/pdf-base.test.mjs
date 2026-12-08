// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/pdf-base.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { groupLines, parseBRL, monthFromName } from "../src/lib/parsers/pdf/text.ts";
import { indexOfPdfHeader } from "../src/lib/parsers/pdf/extract.ts";

test("parseBRL entende os formatos dos bancos", () => {
  assert.equal(parseBRL("1.330,28"), 1330.28);
  assert.equal(parseBRL("R$ 26,00"), 26);
  assert.equal(parseBRL("-R$ 1.330,28"), -1330.28);
  assert.equal(parseBRL("+ R$ 1.798,92"), 1798.92);
  assert.equal(parseBRL("1.225,59 -"), -1225.59);
  assert.equal(parseBRL("0652033"), null);
  assert.equal(parseBRL("09/10"), null);
});

test("monthFromName aceita nome e abreviação", () => {
  assert.equal(monthFromName("Dezembro"), 12);
  assert.equal(monthFromName("jul."), 7);
  assert.equal(monthFromName("Março"), 3);
  assert.equal(monthFromName("Saldo"), null);
});

test("groupLines junta pela altura e ordena por x", () => {
  const lines = groupLines([
    { page: 1, x: 300, y: 700, s: "B" },
    { page: 1, x: 40, y: 701.5, s: "A" },
    { page: 1, x: 40, y: 680, s: "C" },
    { page: 1, x: 90, y: 680, s: "  " },
    { page: 2, x: 10, y: 800, s: "D" },
  ]);
  assert.deepEqual(lines, [
    { page: 1, cells: [{ x: 40, s: "A" }, { x: 300, s: "B" }] },
    { page: 1, cells: [{ x: 40, s: "C" }] },
    { page: 2, cells: [{ x: 10, s: "D" }] },
  ]);
});

test("indexOfPdfHeader acha o começo depois de lixo", () => {
  const junk = new Uint8Array([0, 0, 0, 0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
  assert.equal(indexOfPdfHeader(junk), 3);
  assert.equal(indexOfPdfHeader(new TextEncoder().encode("%PDF-1.7")), 0);
  assert.equal(indexOfPdfHeader(new Uint8Array([1, 2, 3])), -1);
});
