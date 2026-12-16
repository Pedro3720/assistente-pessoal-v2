// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/academia-base.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, filterExercises, groupExercises } from "../src/lib/gym/search.ts";
import { routineSummary, groupRoutines, duplicateRoutine, routineChanged } from "../src/lib/gym/routine.ts";

const ex = (id, name, primary_muscle = "chest", equipment = "dumbbell", user_id = null, archived = false) => ({
  id, name, primary_muscle, equipment, user_id, archived, secondary_muscles: [], kind: "weight_reps",
});

const LIB = [
  ex(1, "Supino Inclinado (Halter)"),
  ex(2, "Supino Reto (Barra)", "chest", "barbell"),
  ex(3, "Agachamento Livre (Barra)", "quads", "barbell"),
  ex(4, "Peito Inferior", "chest", "machine", "u1"),
  ex(5, "Rosca Antiga", "biceps", "dumbbell", "u1", true),
  ex(6, "Ábdominal Supra (Peso do corpo)", "abs", "bodyweight"),
];

test("normalize tira acento, maiúscula e espaços extras", () => {
  assert.equal(normalize("  Ábdominal   SUPRA "), "abdominal supra");
});

test("busca por palavras em qualquer ordem e sem acento", () => {
  const q = (text) => filterExercises(LIB, { text, muscles: [], equipment: [] }).map((e) => e.id);
  assert.deepEqual(q("supino incl"), [1]);
  assert.deepEqual(q("INCLINADO supino"), [1]);
  assert.deepEqual(q("agachamento"), [3]);
  assert.deepEqual(q("abdominal"), [6]);
  assert.deepEqual(q(""), [1, 2, 3, 4, 6]); // arquivado fica de fora
});

test("filtros por grupo e por equipamento se somam", () => {
  const r = filterExercises(LIB, { text: "", muscles: ["chest"], equipment: ["barbell"] });
  assert.deepEqual(r.map((e) => e.id), [2]);
  const r2 = filterExercises(LIB, { text: "", muscles: ["chest", "quads"], equipment: [] });
  assert.deepEqual(r2.map((e) => e.id), [1, 2, 3, 4]);
});

test("meus exercícios antes da base, cada grupo em ordem alfabética", () => {
  const g = groupExercises(filterExercises(LIB, { text: "", muscles: [], equipment: [] }));
  assert.deepEqual(g.mine.map((e) => e.id), [4]);
  assert.deepEqual(g.base.map((e) => e.name), [
    "Ábdominal Supra (Peso do corpo)",
    "Agachamento Livre (Barra)",
    "Supino Inclinado (Halter)",
    "Supino Reto (Barra)",
  ]);
});

const routine = (id, name, folder_id, exerciseIds, position = 0) => ({
  id, name, folder_id, position, notes: null,
  exercises: exerciseIds.map((exercise_id) => ({ exercise_id, notes: null, sets: [{ weight_kg: 10, reps: 12 }] })),
});

test("resumo do card mostra até 3 nomes e reticências", () => {
  const byId = new Map(LIB.map((e) => [e.id, e]));
  assert.equal(routineSummary(routine(1, "Peito", null, [1, 2]), byId), "Supino Inclinado (Halter), Supino Reto (Barra)");
  assert.equal(
    routineSummary(routine(1, "Peito", null, [1, 2, 3, 4]), byId),
    "Supino Inclinado (Halter), Supino Reto (Barra), Agachamento Livre (Barra)..."
  );
  assert.equal(routineSummary(routine(1, "Vazia", null, []), byId), "Sem exercícios");
});

test("agrupa fichas por pasta na ordem das pastas e deixa Sem pasta por último", () => {
  const folders = [
    { id: 20, name: "B", position: 1 },
    { id: 10, name: "A", position: 0 },
    { id: 30, name: "Vazia", position: 2 },
  ];
  const routines = [routine(1, "x", 20, [], 1), routine(2, "y", null, []), routine(3, "z", 20, [], 0), routine(4, "w", 10, [])];
  const groups = groupRoutines(routines, folders);
  assert.deepEqual(groups.map((g) => g.folder?.id ?? null), [10, 20, 30, null]);
  assert.deepEqual(groups[1].routines.map((r) => r.id), [3, 1]);
  assert.deepEqual(groupRoutines([routine(1, "x", 10, [])], folders).map((g) => g.folder?.id ?? null), [10, 20, 30]);
});

test("duplicar copia exercícios e séries sem compartilhar arrays", () => {
  const r = routine(7, "Peito", 10, [1, 2]);
  const copy = duplicateRoutine(r);
  assert.equal(copy.name, "Peito (cópia)");
  assert.equal(copy.folder_id, 10);
  assert.equal("id" in copy, false);
  copy.exercises[0].sets[0].reps = 99;
  assert.equal(r.exercises[0].sets[0].reps, 12);
});

test("routineChanged ignora espaços nas pontas e detecta série nova", () => {
  const a = { name: "Peito", notes: "", folder_id: null, exercises: [{ exercise_id: 1, notes: null, sets: [{ weight_kg: 10, reps: 12 }] }] };
  const b = structuredClone(a);
  b.name = " Peito ";
  assert.equal(routineChanged(a, b), false);
  b.exercises[0].sets.push({ weight_kg: 10, reps: 12 });
  assert.equal(routineChanged(a, b), true);
  const c = structuredClone(a);
  c.exercises[0].notes = "";
  assert.equal(routineChanged(a, c), false); // null e vazio são a mesma nota
});

test("sinônimos: termo em inglês e apelido acham o nome em português", () => {
  const lib = [
    ex(10, "Supino Reto (Barra)", "chest", "barbell"),
    ex(11, "Elevação Pélvica (Barra)", "glutes", "barbell"),
    ex(12, "Panturrilha em Pé (Máquina)", "calves", "machine"),
    ex(13, "Stiff (Halter)", "hamstrings", "dumbbell"),
    ex(14, "Rosca Direta (Barra)", "biceps", "barbell"),
  ];
  const q = (text) => filterExercises(lib, { text, muscles: [], equipment: [] }).map((e) => e.id);
  assert.deepEqual(q("bench"), [10]);
  assert.deepEqual(q("hip thrust"), [11]);
  assert.deepEqual(q("gêmeos"), [12]);
  assert.deepEqual(q("rdl"), [13]);
  assert.deepEqual(q("curl barbell"), [14]);
  assert.deepEqual(q("bíceps"), [14]); // pelo grupo muscular
  assert.deepEqual(q("glúteo"), [11]);
  assert.deepEqual(q("dumbbell"), [13]); // pelo equipamento
});
