// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/academia-evolucao.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { muscleSets, setsStatus, weekStartOf, weekStreak, calendarMonth, parseDateParam, parseMonthParam } from "../src/lib/gym/stats.ts";

test("séries por músculo: principal 1, apoio 0,5", () => {
  const info = new Map([
    [1, { primary_muscle: "chest", secondary_muscles: ["triceps", "shoulders"] }],
    [2, { primary_muscle: "triceps", secondary_muscles: [] }],
  ]);
  const w = [{ exercises: [{ exercise_id: 1, sets: [{}, {}, {}, {}] }, { exercise_id: 2, sets: [{}, {}] }, { exercise_id: 99, sets: [{}] }] }];
  const r = muscleSets(w, info);
  assert.equal(r.chest, 4);
  assert.equal(r.triceps, 4);
  assert.equal(r.shoulders, 2);
  assert.equal(r.quads, 0);
  assert.equal(Object.keys(r).length, 15);
});

test("faixa de séries", () => {
  assert.equal(setsStatus(9.5), "low");
  assert.equal(setsStatus(10), "ok");
  assert.equal(setsStatus(20), "ok");
  assert.equal(setsStatus(20.5), "high");
});

test("semana começa na segunda", () => {
  assert.equal(weekStartOf("2026-12-16"), "2026-12-14"); // quarta
  assert.equal(weekStartOf("2026-12-14"), "2026-12-14"); // segunda
  assert.equal(weekStartOf("2026-12-20"), "2026-12-14"); // domingo
  assert.equal(weekStartOf("2027-01-01"), "2026-12-28"); // virada de ano
});

test("sequência: semana atual só entra se bateu, e não quebra se ainda não bateu", () => {
  const c = [
    { week_start: "2026-11-16", workouts: 5 },
    { week_start: "2026-11-23", workouts: 2 },
    { week_start: "2026-11-30", workouts: 5 },
    { week_start: "2026-12-07", workouts: 6 },
    { week_start: "2026-12-14", workouts: 2 },
  ];
  assert.deepEqual(weekStreak(c, 5, "2026-12-14"), { current: 2, best: 2 });
  assert.deepEqual(weekStreak([...c.slice(0, 4), { week_start: "2026-12-14", workouts: 5 }], 5, "2026-12-14"), { current: 3, best: 3 });
  assert.deepEqual(weekStreak(c, 2, "2026-12-14"), { current: 5, best: 5 });
  assert.deepEqual(weekStreak([], 5, "2026-12-14"), { current: 0, best: 0 });
  // semana passada sem treino quebra; o melhor fica no histórico
  assert.deepEqual(weekStreak(c.slice(0, 1), 5, "2026-12-14"), { current: 0, best: 1 });
});

test("calendário: começa na segunda, fecha a semana e põe o treino no dia de São Paulo", () => {
  const items = [
    { id: 1, started_at: "2026-12-02T01:30:00Z" }, // 01/12 22:30 em SP
    { id: 2, started_at: "2026-12-15T12:00:00Z" },
    { id: 3, started_at: "2026-12-15T22:00:00Z" },
  ];
  const days = calendarMonth(2026, 12, items);
  assert.equal(days[0].date, "2026-11-30");
  assert.equal(days.length % 7, 0);
  assert.equal(days[days.length - 1].date, "2027-01-03");
  assert.equal(days.find((d) => d.date === "2026-12-01").items.length, 1);
  assert.equal(days.find((d) => d.date === "2026-12-15").items.length, 2);
  assert.equal(days[0].inMonth, false);
});

test("parâmetros de data", () => {
  assert.equal(parseDateParam("2026-12-14"), "2026-12-14");
  assert.equal(parseDateParam("2026-02-30"), null);
  assert.equal(parseDateParam("x"), null);
  assert.deepEqual(parseMonthParam("2026-12"), { year: 2026, month: 12 });
  assert.equal(parseMonthParam("2026-13"), null);
});

test("comparação com a última vez", async () => {
  const { compareWorkouts } = await import("../src/lib/gym/stats.ts");
  const cur = { started_at: "2026-12-16T10:00:00-03:00", ended_at: "2026-12-16T11:00:00-03:00", exercises: [{ sets: [{ weight_kg: 50, reps: 10 }, { weight_kg: 50, reps: 8 }] }] };
  const prev = { started_at: "2026-12-09T10:00:00-03:00", ended_at: "2026-12-09T11:10:00-03:00", exercises: [{ sets: [{ weight_kg: 45, reps: 10 }] }] };
  const r = Object.fromEntries(compareWorkouts(cur, prev).map((x) => [x.label, x]));
  assert.equal(r["Volume"].delta, 450);
  assert.equal(r["Séries"].delta, 1);
  assert.equal(r["Repetições"].delta, 8);
  assert.equal(r["Duração"].delta, -600);
});
