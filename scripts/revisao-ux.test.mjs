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
  assert.deepEqual(parseDraft(raw(), "", 2000), { values: { title: "Comprar pão" }, attempt: null });
  const attempt = { key: "k", content: "c" };
  assert.deepEqual(parseDraft(raw({ attempt }), "", 2000).attempt, attempt);
  assert.equal(parseDraft(raw({ attempt: { key: 1 } }), "", 2000).attempt, null);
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

test("chave de reenvio: só o índice dela conta como já salvo", async () => {
  const { alreadySaved } = await import("../src/lib/client-key.ts");
  const { readFileSync } = await import("node:fs");
  const sql = readFileSync(new URL("../supabase/migrations/20260701000033_revisao_seguranca.sql", import.meta.url), "utf8");
  assert.ok(sql.includes("t || '_client_key_uidx'"));
  assert.ok(alreadySaved({ code: "23505", message: 'duplicate key value violates unique constraint "bills_client_key_uidx"' }));
  assert.ok(!alreadySaved({ code: "23505", message: 'violates unique constraint "transactions_external_uidx"' }));
  assert.ok(!alreadySaved({ code: "42501", message: "_client_key_uidx" }) && !alreadySaved(null));
});
