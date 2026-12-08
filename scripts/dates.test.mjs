import { test } from "node:test";
import assert from "node:assert/strict";
import { addDaysISO, monthGrid, monthTitle, parseTime, slotIndex, nowTimeSP } from "../src/lib/dates.ts";

test("addDaysISO cruza mês e ano", () => {
  assert.equal(addDaysISO("2026-12-31", 1), "2027-01-01");
  assert.equal(addDaysISO("2026-03-01", -1), "2026-02-28");
  assert.equal(addDaysISO("2026-12-08", 0), "2026-12-08");
});

test("monthGrid: 42 dias começando no domingo", () => {
  const g = monthGrid(2026, 12); // 1/12/2026 é terça
  assert.equal(g.length, 42);
  assert.equal(g[0], "2026-11-29");
  assert.equal(g[2], "2026-12-01");
  assert.equal(g[41], "2027-01-09");
  const f = monthGrid(2026, 2); // 1/2/2026 é domingo
  assert.equal(f[0], "2026-02-01");
});

test("monthTitle", () => {
  assert.equal(monthTitle(2026, 12), "Dezembro 2026");
  assert.equal(monthTitle(2027, 3), "Março 2027");
});

test("parseTime normaliza e recusa lixo", () => {
  assert.equal(parseTime("9"), "09:00");
  assert.equal(parseTime("930"), "09:30");
  assert.equal(parseTime("1430"), "14:30");
  assert.equal(parseTime("14:3"), "14:30");
  assert.equal(parseTime("14h"), "14:00");
  assert.equal(parseTime("14h30"), "14:30");
  assert.equal(parseTime(" 08:05 "), "08:05");
  assert.equal(parseTime(""), "");
  assert.equal(parseTime("25:00"), null);
  assert.equal(parseTime("12:60"), null);
  assert.equal(parseTime("abc"), null);
  assert.equal(parseTime("12345"), null);
});

test("slotIndex arredonda para 15 minutos", () => {
  assert.equal(slotIndex("00:00"), 0);
  assert.equal(slotIndex("14:30"), 58);
  assert.equal(slotIndex("14:07"), 56);
  assert.equal(slotIndex("14:08"), 57);
  assert.equal(slotIndex("23:55"), 0);
});

test("nowTimeSP tem formato HH:MM", () => {
  assert.match(nowTimeSP(), /^([01]\d|2[0-3]):[0-5]\d$/);
});
