import { test } from "node:test";
import assert from "node:assert/strict";
import { newPanelKey, hashPanelKey } from "../src/lib/panel/key.ts";
import { readPanel } from "../src/lib/panel/service.ts";

const AGORA = new Date("2026-12-22T15:00:00-03:00");

function fakeDb(tables, failing = null) {
  return {
    from(name) {
      let rows = [...tables[name]];
      let patch = null;
      const result = () => {
        if (name === failing) return { data: null, error: { message: "fora do ar" } };
        if (patch) rows.forEach((r) => Object.assign(r, patch));
        return { data: rows, error: null };
      };
      const time = (v) => (/T/.test(String(v)) ? new Date(v).getTime() : v);
      const q = {
        select: () => q,
        update: (p) => ((patch = p), q),
        eq: (c, v) => ((rows = rows.filter((r) => r[c] === v)), q),
        neq: (c, v) => ((rows = rows.filter((r) => r[c] !== v)), q),
        gte: (c, v) => ((rows = rows.filter((r) => time(r[c]) >= time(v))), q),
        lte: (c, v) => ((rows = rows.filter((r) => time(r[c]) <= time(v))), q),
        order: () => q,
        maybeSingle: async () => { const { data, error } = result(); return { data: data?.[0] ?? null, error }; },
        then: (ok, bad) => Promise.resolve(result()).then(ok, bad),
      };
      return q;
    },
  };
}

function cenario() {
  const [ana, bia] = [newPanelKey(), newPanelKey()];
  const ev = (user_id, title, o = {}) => ({ user_id, title, starts_at: "2026-12-22T18:00:00-03:00", ends_at: null, all_day: false, repeat: "none", ...o });
  const tk = (user_id, title, status = "pending") => ({ user_id, title, status, priority: "medium", due_on: null });
  const tables = {
    panel_keys: [{ user_id: "ana", key_hash: hashPanelKey(ana), last_used_at: null }, { user_id: "bia", key_hash: hashPanelKey(bia), last_used_at: null }],
    events: [ev("ana", "Da Ana"), ev("ana", "Toda semana", { repeat: "weekly", starts_at: "2026-12-01T09:00:00-03:00" }), ev("ana", "Ontem", { starts_at: "2026-12-21T18:00:00-03:00" }), ev("bia", "Da Bia")],
    tasks: [tk("ana", "Pendente"), tk("ana", "Em andamento", "in_progress"), tk("ana", "Feita", "completed"), tk("bia", "Tarefa da Bia")],
  };
  return { ana, bia, tables };
}

test("chave certa devolve só o dia da própria conta", async () => {
  const { ana, tables } = cenario();
  const { status, body } = await readPanel(fakeDb(tables), ana, AGORA);
  assert.equal(status, 200);
  assert.deepEqual(body.events.map((e) => e.title), ["Toda semana", "Da Ana"]);
  assert.deepEqual(body.tasks.map((t) => t.title), ["Pendente", "Em andamento"]);
  assert.equal(body.taskCount, 2);
  assert.deepEqual(Object.keys(body).sort(), ["date", "events", "taskCount", "tasks"]);
  assert.equal(tables.panel_keys[0].last_used_at, AGORA.toISOString());
  assert.equal(tables.panel_keys[1].last_used_at, null);
});

test("chave errada, cancelada ou ausente: 401", async () => {
  const { ana, tables } = cenario();
  assert.equal((await readPanel(fakeDb(tables), newPanelKey(), AGORA)).status, 401);
  assert.equal((await readPanel(fakeDb(tables), null, AGORA)).status, 401);
  tables.panel_keys = tables.panel_keys.filter((k) => k.user_id !== "ana");
  assert.equal((await readPanel(fakeDb(tables), ana, AGORA)).status, 401);
});

test("banco fora do ar é 503, nunca 401", async () => {
  for (const t of ["panel_keys", "events", "tasks"]) {
    const { ana, tables } = cenario();
    assert.equal((await readPanel(fakeDb(tables, t), ana, AGORA)).status, 503);
  }
});
