import { test } from "node:test";
import assert from "node:assert/strict";
import { changedFields, parseDraft, DRAFT_DAYS } from "../src/lib/drafts.ts";
import { fetchAll } from "../src/lib/supabase/fetch-all.ts";

const raw = (o) => JSON.stringify({ at: 1000, base: "", values: { title: "Comprar pão" }, ...o });

test("rascunho guarda só o que a pessoa mudou (a data de hoje não entra)", () => {
  const initial = { title: "", date: "2026-12-27", tags: [1] };
  assert.deepEqual(changedFields(initial, { ...initial, title: "Oi", tags: [1] }), { title: "Oi" });
  assert.deepEqual(changedFields(initial, { ...initial }), {});
  assert.deepEqual(changedFields(initial, { ...initial, date: "2026-12-30" }), { date: "2026-12-30" });
});

test("rascunho volta, vence em 7 dias e não passa por cima de dado novo do servidor", () => {
  assert.deepEqual(parseDraft(raw(), "", 2000), { title: "Comprar pão" });
  assert.equal(parseDraft(raw(), "", 1000 + DRAFT_DAYS * 86_400_000 + 1), null);
  assert.equal(parseDraft(raw({ base: "velho" }), "novo", 2000), null);
  for (const bad of [null, "", "{", "[]", raw({ values: null }), raw({ values: {} }), raw({ at: "x" })]) assert.equal(parseDraft(bad, "", 2000), null);
});

test("fetchAll junta todas as páginas e repassa o erro", async () => {
  const all = Array.from({ length: 2500 }, (_, i) => i);
  assert.equal((await fetchAll(async (a, b) => ({ data: all.slice(a, b + 1), error: null }))).length, 2500);
  assert.equal((await fetchAll(async (a, b) => ({ data: all.slice(0, 1000).slice(a, b + 1), error: null }))).length, 1000);
  await assert.rejects(fetchAll(async () => ({ data: null, error: { message: "caiu" } })), /caiu/);
});

test("o nome do índice da chave de reenvio é o mesmo no código e na migração", async () => {
  const { readFileSync } = await import("node:fs");
  const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
  const name = read("src/lib/actions/finance.ts").match(/transactions_client_key_\w+/)[0];
  assert.ok(read("supabase/migrations/20260701000033_revisao_seguranca.sql").includes(`create unique index ${name} `));
});
