import { test } from "node:test";
import assert from "node:assert/strict";
import { newPanelKey, hashPanelKey, bearerKey } from "../src/lib/panel/key.ts";
import { buildPanelDay } from "../src/lib/panel/day.ts";

const ev = (o) => ({ title: "Evento", starts_at: "2026-12-22T18:00:00-03:00", ends_at: null, all_day: false, repeat: "none", ...o });
const tk = (o) => ({ title: "Tarefa", priority: "medium", due_on: null, ...o });
const HOJE = "2026-12-22"; // terça

test("chave: 43 caracteres, sempre outra, e o hash não é a chave", () => {
  const a = newPanelKey();
  assert.match(a, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(a, newPanelKey());
  assert.match(hashPanelKey(a), /^[0-9a-f]{64}$/);
});

test("cabeçalho: só Bearer com a chave no formato certo", () => {
  const k = newPanelKey();
  assert.equal(bearerKey(`Bearer ${k}`), k);
  for (const h of [null, "", k, `Basic ${k}`, "Bearer curta", `Bearer ${k}x`]) assert.equal(bearerKey(h), null);
});

test("evento de hoje, inclusive perto da meia-noite em UTC", () => {
  const d = buildPanelDay([ev({ title: "Tarde da noite", starts_at: "2026-12-23T01:30:00Z" }), ev({ title: "Amanhã", starts_at: "2026-12-23T03:30:00Z" })], [], HOJE);
  assert.deepEqual(d.events.map((e) => e.title), ["Tarde da noite"]);
  assert.equal(d.events[0].start, "2026-12-22T22:30:00-03:00");
});

test("repetições caem hoje com a hora original e a mesma duração", () => {
  const d = buildPanelDay([
    ev({ title: "Diário", repeat: "daily", starts_at: "2026-12-01T09:00:00-03:00", ends_at: "2026-12-01T10:30:00-03:00" }),
    ev({ title: "Semanal", repeat: "weekly", starts_at: "2026-12-15T08:00:00-03:00" }),
    ev({ title: "Outro dia da semana", repeat: "weekly", starts_at: "2026-12-16T08:00:00-03:00" }),
    ev({ title: "Mensal", repeat: "monthly", starts_at: "2026-10-22T07:00:00-03:00" }),
    ev({ title: "Ainda não começou", repeat: "daily", starts_at: "2026-12-23T06:00:00-03:00" }),
  ], [], HOJE);
  assert.deepEqual(d.events.map((e) => e.title), ["Mensal", "Semanal", "Diário"]);
  assert.equal(new Date(d.events[2].end).getTime() - new Date(d.events[2].start).getTime(), 90 * 60_000);
});

test("mensal no dia 31 vale no último dia do mês curto", () => {
  const e = ev({ repeat: "monthly", starts_at: "2026-10-31T07:00:00-03:00" });
  assert.equal(buildPanelDay([e], [], "2026-11-30").events.length, 1);
});

test("dia inteiro vem primeiro", () => {
  const d = buildPanelDay([ev({ title: "Cedo", starts_at: "2026-12-22T06:00:00-03:00" }), ev({ title: "Feriado", all_day: true, starts_at: "2026-12-22T12:00:00-03:00" })], [], HOJE);
  assert.deepEqual(d.events.map((e) => [e.title, e.allDay]), [["Feriado", true], ["Cedo", false]]);
});

test("tarefas: atrasadas, de hoje, prioridade alta, demais; até quatro e o total", () => {
  const d = buildPanelDay([], [
    tk({ title: "comum" }), tk({ title: "alta", priority: "high" }), tk({ title: "hoje", due_on: HOJE }),
    tk({ title: "atrasada", due_on: "2026-12-20" }), tk({ title: "futura", due_on: "2026-12-30" }),
  ], HOJE);
  assert.deepEqual(d.tasks.map((t) => t.title), ["atrasada", "hoje", "alta", "comum"]);
  assert.equal(d.taskCount, 5);
});
