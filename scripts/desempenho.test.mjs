// Guardas da onda de desempenho (spec 2026-12-15-desempenho-design.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
function walk(dir) {
  const out = [];
  for (const name of readdirSync(path.join(ROOT, dir))) {
    const rel = path.join(dir, name);
    if (statSync(path.join(ROOT, rel)).isDirectory()) out.push(...walk(rel));
    else if (/\.(ts|tsx)$/.test(name)) out.push(rel.split(path.sep).join("/"));
  }
  return out;
}

test("funções da Vercel em São Paulo (gru1), perto do Supabase sa-east-1", () => {
  const cfg = JSON.parse(read("vercel.json"));
  assert.deepEqual(cfg.regions, ["gru1"]);
});

test("middleware não roda em arquivos estáticos do PWA", () => {
  const src = read("middleware.ts");
  const m = src.match(/matcher:\s*\[[\s\S]*?"([^"]+)"/);
  assert.ok(m, "matcher não encontrado");
  // m[1] é o texto cru do literal TS, com as barras duplicadas; o JSON.parse desfaz o escape
  const re = new RegExp("^" + JSON.parse('"' + m[1] + '"') + "$");
  for (const p of ["/sw.js", "/manifest.webmanifest", "/offline.html", "/pdf.worker.min.mjs", "/logo.png", "/_next/static/x.js"]) {
    assert.equal(re.test(p), false, `${p} não deveria passar pelo middleware`);
  }
  for (const p of ["/", "/financas", "/login", "/api/cron/reminders", "/tarefas"]) {
    assert.equal(re.test(p), true, `${p} deveria passar pelo middleware`);
  }
});

test("auth.getUser() no servidor só passa pelo helper getAuthUser", () => {
  const permitidos = new Set([
    "src/lib/auth/user.ts", // o helper
    "src/lib/supabase/middleware.ts", // borda, requisição própria
    "src/components/profile/google-identity.tsx", // cliente (navegador)
  ]);
  const achados = walk("src")
    .filter((f) => !f.startsWith("src/app/api/")) // route handlers: uma chamada por requisição
    .filter((f) => !permitidos.has(f))
    .filter((f) => /auth\.getUser\(/.test(read(f)));
  assert.deepEqual(achados, []);
});

// Onde router.refresh() continua: fluxos raros que não dá para conferir sem mexer em
// dado real ou serviço externo (ver tabela do plano). O número é a quantidade por arquivo.
const REFRESH_PERMITIDO = {
  "src/components/auth/new-password-form.tsx": 1, // troca de sessão + router.push("/")
  "src/components/finance/finance-header.tsx": 1, // categorias iniciais (usuário novo)
  "src/components/finance/import-modal.tsx": 1, // Importar
  "src/components/finance/reset-finance-sheet.tsx": 1, // Zerar Finanças
  "src/components/finance/connect-bank.tsx": 1, // Pluggy
  "src/components/finance/pluggy-connections.tsx": 2, // Pluggy: desconectar e sincronizar
  "src/components/finance/account-sheet.tsx": 1, // Pluggy: sincronizar
  "src/components/calendar/google-import-button.tsx": 1, // Google Agenda
  "src/components/session-care.tsx": 1, // volta ao app depois de 10 min fora: dados velhos
};

function refreshCount(prefix) {
  const out = {};
  for (const f of walk("src").filter((f) => f.startsWith(prefix))) {
    const n = (read(f).match(/router\.refresh\(\)/g) ?? []).length;
    if (n) out[f] = n;
  }
  return out;
}
const permitidoEm = (prefix) =>
  Object.fromEntries(Object.entries(REFRESH_PERMITIDO).filter(([f]) => f.startsWith(prefix)));

test("Finanças: sem router.refresh() depois de ação que já revalida", () => {
  assert.deepEqual(refreshCount("src/components/finance/"), permitidoEm("src/components/finance/"));
});

test("App inteiro: router.refresh() só nos fluxos permitidos", () => {
  assert.deepEqual(refreshCount("src/"), REFRESH_PERMITIDO);
});
