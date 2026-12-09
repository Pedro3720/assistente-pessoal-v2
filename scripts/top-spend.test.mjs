// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/top-spend.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { topSpend } from "../src/lib/finance/top-spend.ts";

const c = (key, total, share) => ({ key, name: `Cat ${key}`, icon: "tag", total, share, color: "#000" });

test("menos categorias que n: devolve como está, sem Outros", () => {
  assert.deepEqual(topSpend([c("1", 60, 0.6), c("2", 40, 0.4)], 4).map((x) => x.key), ["1", "2"]);
});

test("mais que n: junta o resto em Outros", () => {
  const out = topSpend([c("1", 50, 0.5), c("2", 20, 0.2), c("3", 15, 0.15), c("4", 10, 0.1), c("5", 3, 0.03), c("6", 2, 0.02)], 4);
  assert.deepEqual(out.map((x) => x.key), ["1", "2", "3", "4", "outros"]);
  const o = out[4];
  assert.equal(o.name, "Outros");
  assert.equal(o.total, 5);
  assert.ok(Math.abs(o.share - 0.05) < 1e-9);
  assert.equal(o.color, "#64748b");
});

test("exatamente n e lista vazia", () => {
  assert.equal(topSpend([c("1", 1, 0.25), c("2", 1, 0.25), c("3", 1, 0.25), c("4", 1, 0.25)], 4).length, 4);
  assert.deepEqual(topSpend([], 4), []);
});
