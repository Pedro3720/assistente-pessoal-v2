// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/rosca.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { donutArcs, incomeShare } from "../src/lib/finance/donut.ts";

const opts = { radius: 62, width: 11, gapDeg: 5 };
const C = 2 * Math.PI * 62;
const capDeg = (11 / C) * 360;
const deg = (len) => (len / C) * 360;

test("fatias seguidas: cada uma começa onde a anterior terminou, mais o respiro", () => {
  const arcs = donutArcs([0.4, 0.35, 0.25], opts);
  assert.equal(arcs.length, 3);
  assert.ok(Math.abs(arcs[0].startDeg - (-90 + 2.5 + capDeg / 2)) < 1e-9);
  for (let i = 1; i < arcs.length; i++) {
    const end = arcs[i - 1].startDeg + deg(arcs[i - 1].length) + capDeg / 2;
    assert.ok(Math.abs(arcs[i].startDeg - (end + 5 + capDeg / 2)) < 1e-9);
  }
  const sum = arcs.reduce((s, a) => s + deg(a.length) + capDeg + 5, 0);
  assert.ok(Math.abs(sum - 360) < 1e-9);
});

test("fatia minúscula fica com o comprimento mínimo e uma fatia só fecha o anel", () => {
  const arcs = donutArcs([0.995, 0.005], opts);
  assert.equal(arcs[1].length, 0.01);
  assert.deepEqual(donutArcs([1], opts), [{ length: C, startDeg: -90 }]);
});

test("selo: quanto das receitas já saiu", () => {
  assert.deepEqual(incomeShare(5534.89, 3291.42), { pct: 168, over: true });
  assert.deepEqual(incomeShare(1000, 2000), { pct: 50, over: false });
  assert.deepEqual(incomeShare(1000, 1000), { pct: 100, over: false });
  assert.equal(incomeShare(1000, 0), null);
});
