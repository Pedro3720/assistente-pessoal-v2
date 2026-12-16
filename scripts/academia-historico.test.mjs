// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/academia-historico.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { markRecords, currentBests, groupByMonth, workoutCardSummary, workoutTotals } from "../src/lib/gym/history.ts";

const KINDS = new Map([[1, "weight_reps"], [2, "reps"]]);
const wk = (id, started_at, exercises) => ({ id, started_at, ended_at: started_at, title: `T${id}`, notes: null, routine_id: null, exercises });
const ex = (exercise_id, sets) => ({ exercise_id, notes: null, sets: sets.map(([weight_kg, reps]) => ({ weight_kg, reps })) });

const W = [
  wk(3, "2026-12-10T10:00:00Z", [ex(1, [[45, 5]])]),
  wk(1, "2026-11-28T10:00:00Z", [ex(1, [[40, 10]]), ex(2, [[null, 12]])]),
  wk(2, "2026-12-03T10:00:00Z", [ex(1, [[42.5, 8], [40, 11]]), ex(2, [[null, 15]])]),
];

test("recordes marcados em ordem cronológica (primeiro treino não conta)", () => {
  const r = markRecords(W, KINDS);
  assert.deepEqual(r[1] ?? [], []);
  assert.deepEqual(r[2], [
    { exercise_id: 1, set: 0, weight: true, reps: false },
    { exercise_id: 1, set: 1, weight: false, reps: true },
    { exercise_id: 2, set: 0, weight: false, reps: true },
  ]);
  assert.deepEqual(r[3], [{ exercise_id: 1, set: 0, weight: true, reps: false }]);
});

test("apagar um treino do meio recalcula", () => {
  const r = markRecords(W.filter((w) => w.id !== 2), KINDS);
  assert.deepEqual(r[3], [{ exercise_id: 1, set: 0, weight: true, reps: false }]);
  const r2 = markRecords(W.filter((w) => w.id !== 1), KINDS);
  assert.deepEqual(r2[2] ?? [], []); // agora o treino 2 é a primeira vez
});

test("melhores atuais: maior carga, top 5 cargas com mais reps e mais reps", () => {
  const sets = [
    { weight_kg: 40, reps: 10, at: "2026-11-28" },
    { weight_kg: 40, reps: 12, at: "2026-12-01" },
    { weight_kg: 42.5, reps: 8, at: "2026-12-03" },
    { weight_kg: 45, reps: 5, at: "2026-12-10" },
    { weight_kg: 30, reps: 15, at: "2026-11-01" },
    { weight_kg: 35, reps: 12, at: "2026-11-05" },
    { weight_kg: 37.5, reps: 12, at: "2026-11-07" },
  ];
  const b = currentBests(sets);
  assert.deepEqual(b.maxWeight, { weight_kg: 45, reps: 5, at: "2026-12-10" });
  assert.deepEqual(b.byWeight.map((x) => [x.weight_kg, x.reps]), [[45, 5], [42.5, 8], [40, 12], [37.5, 12], [35, 12]]);
  assert.deepEqual(b.maxReps, { weight_kg: 30, reps: 15, at: "2026-11-01" });
  assert.deepEqual(currentBests([]), { maxWeight: null, byWeight: [], maxReps: null });
});

test("agrupa por mês no fuso de São Paulo, mais recente primeiro", () => {
  const groups = groupByMonth([
    { id: 1, started_at: "2026-12-01T02:00:00Z" }, // 30/11 23h em SP
    { id: 2, started_at: "2026-12-10T10:00:00Z" },
    { id: 3, started_at: "2026-11-15T10:00:00Z" },
  ]);
  assert.deepEqual(groups.map((g) => [g.label, g.items.map((i) => i.id)]), [
    ["dezembro de 2026", [2]],
    ["novembro de 2026", [1, 3]],
  ]);
});

test("resumo do card e totais", () => {
  const names = new Map([[1, "Supino Reto (Barra)"], [2, "Paralelas (Peso do corpo)"]]);
  const w = W[2];
  assert.equal(workoutCardSummary(w, names), "2 × Supino Reto (Barra), 1 × Paralelas (Peso do corpo)");
  assert.deepEqual(workoutTotals(w), { volume: 42.5 * 8 + 40 * 11, sets: 3, seconds: 0 });
});
