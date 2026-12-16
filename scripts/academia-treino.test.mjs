// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/academia-treino.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkRecord, addBest, workoutRecords } from "../src/lib/gym/records.ts";
import { buildHistory, suggestion } from "../src/lib/gym/previous.ts";
import {
  startWorkout, addExercises, removeExercise, replaceExercise, moveExercise, addSet, removeSet, editSet,
  toggleDone, summary, undoneCount, toPayload, routineFromWorkout, differsFromRoutine,
} from "../src/lib/gym/workout-state.ts";
import { restRemaining, adjustRest, formatClock } from "../src/lib/gym/rest-timer.ts";
import { applyKey } from "../src/lib/gym/keypad.ts";

// ── Recordes ────────────────────────────────────────────────
test("sem histórico não há recorde", () => {
  assert.deepEqual(checkRecord([], { weight_kg: 100, reps: 10 }, "weight_reps"), { weight: false, reps: false });
});

test("recorde de carga: maior que todas as anteriores", () => {
  const bests = [[40, 10], [45, 6]];
  assert.deepEqual(checkRecord(bests, { weight_kg: 47.5, reps: 3 }, "weight_reps"), { weight: true, reps: false });
  assert.deepEqual(checkRecord(bests, { weight_kg: 45, reps: 6 }, "weight_reps"), { weight: false, reps: false });
});

test("recorde de reps: mais reps que todas com carga igual ou maior", () => {
  const bests = [[40, 10], [45, 6]];
  assert.equal(checkRecord(bests, { weight_kg: 45, reps: 7 }, "weight_reps").reps, true);
  assert.equal(checkRecord(bests, { weight_kg: 40, reps: 11 }, "weight_reps").reps, true);
  assert.equal(checkRecord(bests, { weight_kg: 40, reps: 10 }, "weight_reps").reps, false);
  // 42 kg × 8: com 45 kg o máximo foi 6, com 40 não conta (carga menor)
  assert.equal(checkRecord(bests, { weight_kg: 42, reps: 8 }, "weight_reps").reps, true);
  assert.equal(checkRecord(bests, { weight_kg: 42, reps: 6 }, "weight_reps").reps, false);
});

test("só reps: recorde quando passa o máximo de reps", () => {
  const bests = [[0, 15]];
  assert.deepEqual(checkRecord(bests, { weight_kg: null, reps: 16 }, "reps"), { weight: false, reps: true });
  assert.deepEqual(checkRecord(bests, { weight_kg: null, reps: 15 }, "reps"), { weight: false, reps: false });
});

test("addBest guarda o máximo de reps por carga", () => {
  let b = addBest([], { weight_kg: 40, reps: 8 });
  b = addBest(b, { weight_kg: 40, reps: 10 });
  b = addBest(b, { weight_kg: 40, reps: 9 });
  b = addBest(b, { weight_kg: null, reps: 5 });
  assert.deepEqual(b, [[0, 5], [40, 10]]);
});

test("workoutRecords conta séries anteriores do mesmo treino", () => {
  const prior = { 1: [[40, 10]] };
  const recs = workoutRecords(prior, [
    { exercise_id: 1, kind: "weight_reps", sets: [{ weight_kg: 42.5, reps: 8 }, { weight_kg: 42.5, reps: 8 }, { weight_kg: 42.5, reps: 9 }] },
    { exercise_id: 2, kind: "weight_reps", sets: [{ weight_kg: 20, reps: 10 }, { weight_kg: 25, reps: 10 }] }, // primeira vez: sem recorde
  ]);
  assert.deepEqual(recs, [
    { exercise_id: 1, set: 0, weight: true, reps: false },
    { exercise_id: 1, set: 2, weight: false, reps: true },
  ]);
});

// ── Histórico e sugestão ────────────────────────────────────
const ROWS = [
  { exercise_id: 1, workout_id: 10, started_at: "2026-12-01T10:00:00Z", position: 0, sets: [{ position: 1, weight_kg: "40", reps: 8 }, { position: 0, weight_kg: "40.00", reps: 10 }] },
  { exercise_id: 1, workout_id: 11, started_at: "2026-12-08T10:00:00Z", position: 0, sets: [{ position: 0, weight_kg: "42.5", reps: 8 }] },
  { exercise_id: 2, workout_id: 11, started_at: "2026-12-08T10:00:00Z", position: 1, sets: [{ position: 0, weight_kg: null, reps: 15 }] },
];

test("buildHistory pega a última vez e junta os melhores", () => {
  const h = buildHistory(ROWS);
  assert.deepEqual(h[1].last, [{ weight_kg: 42.5, reps: 8 }]);
  assert.deepEqual(h[1].bests, [[40, 10], [42.5, 8]]);
  assert.equal(h[1].lastAt, "2026-12-08T10:00:00Z");
  assert.deepEqual(h[2].bests, [[0, 15]]);
});

test("sugestão: anterior na mesma posição, senão a ficha", () => {
  const h = buildHistory(ROWS);
  const plan = [{ weight_kg: 30, reps: 12 }, { weight_kg: 30, reps: 12 }];
  assert.deepEqual(suggestion(h[1], plan, 0), { weight_kg: 42.5, reps: 8 });
  assert.deepEqual(suggestion(h[1], plan, 1), { weight_kg: 30, reps: 12 });
  assert.deepEqual(suggestion(undefined, plan, 0), { weight_kg: 30, reps: 12 });
  assert.deepEqual(suggestion(undefined, [], 3), { weight_kg: null, reps: null });
});

// ── Estado do treino ────────────────────────────────────────
const KINDS = new Map([[1, "weight_reps"], [2, "reps"], [3, "weight_reps"]]);
const routine = {
  id: 5, name: "Peito", notes: null, folder_id: null, position: 0,
  exercises: [
    { exercise_id: 1, notes: "Pegada fechada", sets: [{ weight_kg: 30, reps: 12 }, { weight_kg: 30, reps: 12 }] },
    { exercise_id: 2, notes: null, sets: [{ weight_kg: null, reps: 15 }] },
  ],
};
const base = () =>
  startWorkout({
    routine, kinds: KINDS, history: buildHistory(ROWS), rest_seconds: 90,
    user_id: "u1", client_id: "c1", now: "2026-12-15T10:00:00.000Z",
  });

test("treino da ficha copia exercícios, notas fixas e número de séries", () => {
  const w = base();
  assert.equal(w.title, "Peito");
  assert.equal(w.routine_id, 5);
  assert.equal(w.exercises.length, 2);
  assert.equal(w.exercises[0].fixedNote, "Pegada fechada");
  assert.equal(w.exercises[0].sets.length, 2);
  assert.equal(w.exercises[0].sets[0].weight, "");
  assert.equal(w.exercises[0].sets[0].done, false);
});

test("treino vazio chama Treino livre", () => {
  const w = startWorkout({ routine: null, kinds: KINDS, history: {}, rest_seconds: 60, user_id: "u1", client_id: "c2", now: "2026-12-15T10:00:00.000Z" });
  assert.equal(w.title, "Treino livre");
  assert.equal(w.routine_id, null);
  assert.equal(w.exercises.length, 0);
});

test("✓ com campos vazios usa a sugestão e marca recorde", () => {
  let w = base();
  const k = w.exercises[0].key;
  // série 1: sugestão é a última vez (42,5 × 8), igual ao histórico: sem recorde
  let r = toggleDone(w, k, 0);
  assert.equal(r.error, undefined);
  w = r.state;
  assert.equal(w.exercises[0].sets[0].weight, "42.5");
  assert.equal(w.exercises[0].sets[0].reps, "8");
  assert.equal(w.exercises[0].sets[0].done, true);
  assert.deepEqual(r.record, null);
  // série 2 digitada mais pesada: recorde de carga
  w = editSet(w, k, 1, { weight: "45", reps: "6" });
  r = toggleDone(w, k, 1);
  assert.deepEqual(r.record, { weight: true, reps: false });
  // desmarcar limpa o selo
  r = toggleDone(r.state, k, 1);
  assert.equal(r.state.exercises[0].sets[1].done, false);
  assert.equal(r.state.exercises[0].sets[1].pr, null);
});

test("✓ sem valor nenhum pede para preencher", () => {
  let w = startWorkout({ routine: null, kinds: KINDS, history: {}, rest_seconds: 60, user_id: "u1", client_id: "c3", now: "2026-12-15T10:00:00.000Z" });
  w = addExercises(w, [3], KINDS);
  const r = toggleDone(w, w.exercises[0].key, 0);
  assert.ok(r.error);
  assert.equal(r.state.exercises[0].sets[0].done, false);
});

test("adicionar, remover, trocar e mover exercícios e séries", () => {
  let w = base();
  w = addExercises(w, [3], KINDS);
  assert.equal(w.exercises.length, 3);
  assert.equal(w.exercises[2].sets.length, 1);
  const k3 = w.exercises[2].key;
  w = moveExercise(w, k3, -1);
  assert.equal(w.exercises[1].exercise_id, 3);
  w = replaceExercise(w, k3, 1, KINDS);
  assert.equal(w.exercises[1].exercise_id, 1);
  w = removeExercise(w, k3);
  assert.equal(w.exercises.length, 2);
  const k = w.exercises[0].key;
  w = addSet(w, k);
  assert.equal(w.exercises[0].sets.length, 3);
  w = removeSet(w, k, 0);
  assert.equal(w.exercises[0].sets.length, 2);
});

test("resumo soma volume e séries marcadas; payload ignora o resto", () => {
  let w = base();
  const [a, b] = w.exercises.map((e) => e.key);
  w = editSet(w, a, 0, { weight: "40", reps: "10" });
  w = toggleDone(w, a, 0).state;
  w = toggleDone(w, b, 0).state; // só reps, sugestão 15
  assert.deepEqual(summary(w), { volume: 400, sets: 2 });
  assert.equal(undoneCount(w), 1);
  const p = toPayload(w, { title: " Peito ", notes: "", ended_at: "2026-12-15T11:00:00.000Z" });
  assert.equal(p.client_id, "c1");
  assert.equal(p.title, "Peito");
  assert.equal(p.notes, null);
  assert.deepEqual(p.exercises, [
    { exercise_id: 1, notes: null, sets: [{ weight_kg: 40, reps: 10 }] },
    { exercise_id: 2, notes: null, sets: [{ weight_kg: null, reps: 15 }] },
  ]);
});

test("diferença com a ficha e ficha atualizada com o que foi feito", () => {
  let w = base();
  const [a, b] = w.exercises.map((e) => e.key);
  w = editSet(w, a, 0, { weight: "30", reps: "12" });
  w = editSet(w, a, 1, { weight: "30", reps: "12" });
  w = toggleDone(toggleDone(w, a, 0).state, a, 1).state;
  w = editSet(w, b, 0, { reps: "15" });
  w = toggleDone(w, b, 0).state;
  assert.equal(differsFromRoutine(w), false);
  w = editSet(w, a, 1, { weight: "32,5" });
  assert.equal(differsFromRoutine(w), true);
  const r = routineFromWorkout(w, "Peito");
  assert.equal(r.id, 5);
  assert.deepEqual(r.exercises[0], { exercise_id: 1, notes: "Pegada fechada", sets: [{ weight_kg: 30, reps: 12 }, { weight_kg: 32.5, reps: 12 }] });
});

// ── Descanso ────────────────────────────────────────────────
test("descanso: restante, +15/-15 com mínimo 0, relógio", () => {
  const now = 1_000_000;
  const end = now + 90_000;
  assert.equal(restRemaining(end, now), 90);
  assert.equal(restRemaining(end, now + 89_500), 1);
  assert.equal(restRemaining(end, now + 95_000), 0);
  assert.equal(adjustRest(end, now, 15), end + 15_000);
  assert.equal(adjustRest(now + 10_000, now, -15), now);
  assert.equal(formatClock(65), "1:05");
  assert.equal(formatClock(3725), "1:02:05");
  assert.equal(formatClock(0), "0:00");
});

// ── Teclado ─────────────────────────────────────────────────
test("teclado: números, ponto único, apagar, +/- com mínimo 0", () => {
  const kg = { decimals: true, fallback: null };
  assert.equal(applyKey("", "4", kg), "4");
  assert.equal(applyKey("0", "5", kg), "5");
  assert.equal(applyKey("42", ".", kg), "42.");
  assert.equal(applyKey("42.", ".", kg), "42.");
  assert.equal(applyKey("42.5", "5", kg), "42.55");
  assert.equal(applyKey("42.55", "5", kg), "42.55");
  assert.equal(applyKey("42.5", "back", kg), "42.");
  assert.equal(applyKey("42.5", "+", kg), "43.5");
  assert.equal(applyKey("0.5", "-", kg), "0");
  assert.equal(applyKey("", "+", { decimals: true, fallback: 40 }), "41");
  const reps = { decimals: false, fallback: null };
  assert.equal(applyKey("8", ".", reps), "8");
  assert.equal(applyKey("99", "9", reps), "999");
  assert.equal(applyKey("999", "9", reps), "999");
  assert.equal(applyKey("", "-", reps), "0");
});

test("editar a carga de uma série já marcada refaz o recorde, sem mexer no texto digitado", () => {
  let w = base();
  const k = w.exercises[0].key;
  w = toggleDone(w, k, 0).state; // 42,5 × 8, igual ao histórico: sem recorde
  assert.equal(w.exercises[0].sets[0].pr, null);
  w = editSet(w, k, 0, { weight: "50." }); // ainda digitando
  assert.equal(w.exercises[0].sets[0].weight, "50.");
  assert.deepEqual(w.exercises[0].sets[0].pr, { weight: true, reps: false });
  w = editSet(w, k, 0, { weight: "40" }); // mais leve: perde o selo
  assert.equal(w.exercises[0].sets[0].pr, null);
  assert.equal(w.exercises[0].sets[0].done, true);
});
