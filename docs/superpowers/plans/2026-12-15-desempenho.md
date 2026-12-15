# Desempenho Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deixar cliques e salvamentos do Zênite rápidos sem mudar visual nem função: funções da Vercel em São Paulo, login conferido uma vez por requisição, sem `router.refresh()` repetido e middleware sem passar por arquivos estáticos.

**Architecture:** Config de região em `vercel.json`. Um helper `getAuthUser()` com `cache()` do React substitui as chamadas repetidas de `auth.getUser()` no servidor; `getProfile()` também ganha `cache()`. Nas janelas, o `router.refresh()` sai onde a Server Action já chama `revalidatePath` (a resposta da ação já traz a tela nova). Um teste de guarda (`scripts/desempenho.test.mjs`) trava as quatro regras para não voltarem.

**Tech Stack:** Next 16.4 (App Router, Turbopack), React 19 (`cache`), @supabase/ssr 0.5, testes com `node --test` (`npm test`).

Spec: `docs/superpowers/specs/2026-12-15-desempenho-design.md`.

## Global Constraints

- Trabalhar só na worktree `D:\Projetos\Zenite\assistente-pessoal-v2-desempenho`, branch `desempenho`. Nunca trocar a branch da pasta principal (`D:\Projetos\Zenite\assistente-pessoal-v2`).
- Commits: `git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit`, mensagem terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Merge e push só com o OK do Pedro.
- Nenhuma mudança visual. Nenhum texto visível novo. Se algum texto for tocado: `rg "—|–" src` sem ocorrência nova.
- Dados reais: em testes no app, só criar itens com o nome "TESTE desempenho" e apagar cada um logo depois. Nunca clicar em Importar, Zerar Finanças, Conectar banco, Sincronizar ou Importar do Google. Não editar dados existentes.
- Cada task termina com `npm test` e `npm run build` passando e um commit. Atualizar `.superpowers/sdd/progress.md` assim que a task fechar.

## Decisão de execução registrada no plano

O spec manda tirar o refresh onde a ação revalida a rota. Todas as 48 chamadas seguem ações que revalidam. Ficam com o refresh, mesmo assim, os fluxos raros que não dá para conferir no app sem mexer em dados reais ou serviços externos (o ganho de velocidade neles é irrelevante e o risco não é verificável):

| Arquivo | Ação | Motivo para manter |
|---|---|---|
| `src/components/auth/new-password-form.tsx` | `updatePassword` + `router.push("/")` | troca de sessão e navegação juntas |
| `src/components/finance/finance-header.tsx` | `ensureDefaultCategories` (só quando não há categorias) | só roda para usuário novo |
| `src/components/finance/import-modal.tsx` | `importStatement` | não clicar em Importar |
| `src/components/finance/reset-finance-sheet.tsx` | `resetFinance` | não clicar em Zerar |
| `src/components/finance/connect-bank.tsx` | `savePluggyItem` | serviço externo |
| `src/components/finance/pluggy-connections.tsx` (2) | `disconnectPluggyItem`, `syncPluggyItem` | serviço externo |
| `src/components/finance/account-sheet.tsx` (linha do `syncPluggyItem`) | `syncPluggyItem` | serviço externo |
| `src/components/calendar/google-import-button.tsx` | `importFromGoogle` | serviço externo |

Todas as outras chamadas saem.

## File Structure

- Create `vercel.json`: região das funções.
- Create `src/lib/auth/user.ts`: `getAuthUser()`, única leitura de sessão no servidor por requisição.
- Create `scripts/desempenho.test.mjs`: testes de guarda (região, matcher, `auth.getUser`, `router.refresh`).
- Modify `middleware.ts`: matcher.
- Modify `src/lib/auth/session.ts`, `src/lib/auth/admin.ts`, `src/lib/data/profile.ts`: usar o helper.
- Modify `src/app/(app)/layout.tsx`, `src/app/(app)/page.tsx`, `src/app/(app)/perfil/page.tsx`, `src/app/(app)/admin/sugestoes/page.tsx`: usar o helper e buscar em paralelo.
- Modify os componentes da lista de refresh (Tasks 3 e 4).

---

### Task 0: Preparar a worktree e medir a base

**Files:**
- Create (não versionado): `.env.local` (cópia de `D:\Projetos\Zenite\assistente-pessoal-v2\.env.local`)
- Create (não versionado): `.superpowers/sdd/progress.md`
- Modify (não commitar, desfazer na Task 5): `.claude/launch.json`

- [ ] **Step 1: Copiar o `.env.local`**

```bash
cp /d/Projetos/Zenite/assistente-pessoal-v2/.env.local /d/Projetos/Zenite/assistente-pessoal-v2-desempenho/.env.local
git -C /d/Projetos/Zenite/assistente-pessoal-v2-desempenho check-ignore .env.local
```
Expected: imprime `.env.local` (ignorado pelo git).

- [ ] **Step 2: Config de dev na porta 3001** (a 3000 é do servidor da pasta principal)

Acrescentar em `.claude/launch.json`, dentro de `configurations`:
```json
{
  "name": "desempenho",
  "runtimeExecutable": "npx",
  "runtimeArgs": ["next", "dev", "-p", "3001"],
  "port": 3001
}
```
Não commitar este arquivo.

- [ ] **Step 3: Subir o dev** com `preview_start {name: "desempenho"}` e abrir `http://localhost:3001/`. A sessão do localhost vale em qualquer porta. Se a primeira navegação mostrar "Você está sem conexão", remover o service worker pelo console (`navigator.serviceWorker.getRegistrations()` e `unregister()`) e recarregar.

- [ ] **Step 4: Medir a base.** No console da página, definir o medidor e rodar duas voltas (a primeira aquece a compilação):

```js
window.__nav = async (href) => {
  const a = [...document.querySelectorAll('a')].find(x => x.getAttribute('href') === href && x.offsetParent);
  if (!a) return href + ': link nao achado';
  performance.clearResourceTimings();
  const t0 = performance.now();
  const before = document.querySelector('main')?.innerText.slice(0, 200);
  a.click();
  while (performance.now() - t0 < 15000) {
    await new Promise(r => setTimeout(r, 20));
    if ((location.pathname + location.search) === href && document.querySelector('main')?.innerText.slice(0, 200) !== before) break;
  }
  return `${href}: ${Math.round(performance.now() - t0)}ms`;
};
const out = [];
for (const h of ['/tarefas','/calendario','/financas','/','/tarefas','/calendario','/financas','/']) out.push(await __nav(h));
out
```
Registrar os números da segunda volta no ledger como "base".

- [ ] **Step 5: Criar o ledger** `.superpowers/sdd/progress.md` com a lista das Tasks 0 a 5, a 0 marcada como completa e os números da base.

---

### Task 1: Região em São Paulo e middleware sem arquivos estáticos

**Files:**
- Create: `vercel.json`
- Modify: `middleware.ts:10-15`
- Create: `scripts/desempenho.test.mjs`

**Interfaces:**
- Produces: `scripts/desempenho.test.mjs` com os helpers `read(rel)` e `walk(dir)`, que as Tasks 2, 3 e 4 reaproveitam acrescentando testes no fim do mesmo arquivo.

- [ ] **Step 1: Escrever os testes que falham**

`scripts/desempenho.test.mjs`:
```js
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
  // m[1] é o texto do literal TS ("\." vira "\." depois do JSON.parse)
  const re = new RegExp("^" + JSON.parse('"' + m[1] + '"') + "$");
  for (const p of ["/sw.js", "/manifest.webmanifest", "/offline.html", "/pdf.worker.min.mjs", "/logo.png", "/_next/static/x.js"]) {
    assert.equal(re.test(p), false, `${p} não deveria passar pelo middleware`);
  }
  for (const p of ["/", "/financas", "/login", "/api/cron/reminders", "/tarefas"]) {
    assert.equal(re.test(p), true, `${p} deveria passar pelo middleware`);
  }
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL em "funções da Vercel" (ENOENT `vercel.json`) e em "middleware" (`/sw.js não deveria passar pelo middleware`).

- [ ] **Step 3: Implementar**

`vercel.json`:
```json
{
  "regions": ["gru1"]
}
```

`middleware.ts`, trocar o bloco `config` por:
```ts
export const config = {
  matcher: [
    /*
     * Aplica em tudo, exceto arquivos estáticos e imagens. Os arquivos do PWA
     * (service worker, manifest, página offline e worker do PDF) também ficam de
     * fora: não precisam de sessão, e sem sessão o sw.js era mandado para /login.
     */
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|offline\\.html|pdf\\.worker\\.min\\.mjs|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
```

- [ ] **Step 4: Rodar e ver passar**

Run: `npm test`
Expected: PASS em todos (os 14 arquivos antigos e os 2 testes novos).

Run: `npm run build`
Expected: termina sem erro e lista `ƒ Proxy (Middleware)`.

- [ ] **Step 5: Conferir no dev** que `http://localhost:3001/sw.js` responde 200 com o código do service worker (`curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/sw.js` → `200`) e que uma aba anônima em `/financas` ainda vai para `/login`.

- [ ] **Step 6: Commit**

```bash
git add vercel.json middleware.ts scripts/desempenho.test.mjs
git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit -m "perf: funções em gru1 e middleware sem arquivos do PWA

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Login conferido uma vez por requisição

**Files:**
- Create: `src/lib/auth/user.ts`
- Modify: `src/lib/auth/session.ts`, `src/lib/auth/admin.ts`, `src/lib/data/profile.ts`
- Modify: `src/app/(app)/layout.tsx:15-25`, `src/app/(app)/page.tsx:27-38`, `src/app/(app)/perfil/page.tsx:11-16`, `src/app/(app)/admin/sugestoes/page.tsx:11-16`
- Modify: `scripts/desempenho.test.mjs`

**Interfaces:**
- Produces: `getAuthUser(): Promise<User | null>` em `@/lib/auth/user` (`User` de `@supabase/supabase-js`), memoizado por requisição. `getProfile(): Promise<Profile | null>` continua com a mesma assinatura, agora memoizado.

- [ ] **Step 1: Teste que falha.** Acrescentar em `scripts/desempenho.test.mjs` (no fim do arquivo):

```js
test("auth.getUser() no servidor só passa pelo helper getAuthUser", () => {
  const permitidos = new Set([
    "src/lib/auth/user.ts",              // o helper
    "src/lib/supabase/middleware.ts",    // borda, requisição própria
    "src/components/profile/google-identity.tsx", // cliente (navegador)
  ]);
  const achados = walk("src")
    .filter((f) => !f.startsWith("src/app/api/")) // route handlers: uma chamada por requisição
    .filter((f) => !permitidos.has(f))
    .filter((f) => /auth\.getUser\(/.test(read(f)));
  assert.deepEqual(achados, []);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL listando `src/app/(app)/admin/sugestoes/page.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/page.tsx`, `src/app/(app)/perfil/page.tsx`, `src/lib/auth/admin.ts`, `src/lib/auth/session.ts`, `src/lib/data/profile.ts`.

- [ ] **Step 3: Criar o helper** `src/lib/auth/user.ts`:

```ts
import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/**
 * Usuário logado, conferido no servidor de auth (getUser, não getClaims) uma
 * vez só por requisição. Layout, página, getProfile e requireUser chamam isto;
 * o cache() do React faz todos dividirem a mesma resposta em vez de perguntar
 * de novo em fila (cada pergunta é uma ida ao Supabase).
 */
export const getAuthUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});
```

- [ ] **Step 4: Usar nos módulos de servidor**

`src/lib/auth/session.ts`, corpo de `requireUser`:
```ts
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth/user";

/**
 * Guard de sessão único e reutilizável para Server Actions que mutam dados.
 * Cria o client do servidor (RLS aplicado com a identidade real, auth.uid()) e
 * exige um usuário autenticado. Lança se não houver sessão.
 *
 * Substitui os ctx() que antes eram copiados em cada arquivo de actions.
 * O tipo de retorno é inferido (mesmo formato { supabase, userId } de antes),
 * com o objeto `user` a mais para quem precisar (ex.: e-mail).
 */
export async function requireUser() {
  const [supabase, user] = await Promise.all([createClient(), getAuthUser()]);
  if (!user) throw new Error("Não autenticado");
  return { supabase, user, userId: user.id };
}
```

`src/lib/auth/admin.ts`, trocar o import de `createClient` por `import { getAuthUser } from "@/lib/auth/user";` e o corpo de `assertAdmin` por:
```ts
export async function assertAdmin(): Promise<void> {
  const user = await getAuthUser();
  if (!isAdminEmail(user?.email)) throw new Error("Acesso restrito");
}
```
(`isAdminEmail` fica igual. `admin.ts` é importado por componentes de servidor e actions; `user.ts` tem `server-only`, conferir no build que nenhum componente cliente importa `admin.ts`: `rg -l "lib/auth/admin" src` e checar que nenhum desses arquivos tem `"use client"`.)

`src/lib/data/profile.ts` inteiro:
```ts
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth/user";
import { parseAppearance } from "@/lib/appearance/schema";
import type { Profile } from "@/types/profile";

/** Memoizado por requisição: layout e página dividem a mesma leitura. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getAuthUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, phone, avatar_url, appearance")
    .eq("id", user.id)
    .maybeSingle();
  if (error) {
    // Perfil é "chrome" (nome/avatar). Se a leitura falhar (ex.: tabela ainda
    // não migrada), degrada para null em vez de derrubar toda a área logada.
    console.error("getProfile falhou:", error.message);
    return null;
  }
  if (!data) return null;
  return { ...(data as Omit<Profile, "appearance">), appearance: parseAppearance(data.appearance) };
});
```

- [ ] **Step 5: Usar nas páginas e buscar em paralelo**

`src/app/(app)/layout.tsx`: trocar o import de `createClient` por `import { getAuthUser } from "@/lib/auth/user";` e o começo da função por:
```tsx
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Os dois em paralelo; getProfile reaproveita a mesma conferência de sessão.
  const [user, profile] = await Promise.all([getAuthUser(), getProfile()]);

  // Defesa em profundidade: o middleware já bloqueia, mas conferimos aqui também.
  if (!user) redirect("/login");

  const isAdmin = isAdminEmail(user.email);
```
(o resto do JSX fica igual).

`src/app/(app)/page.tsx`: trocar `import { createClient } from "@/lib/supabase/server";` por `import { getAuthUser } from "@/lib/auth/user";` e o começo de `Dashboard` por:
```tsx
export default async function Dashboard() {
  // Sessão, perfil e dados em paralelo (antes eram três esperas em fila).
  const [user, profile, result] = await Promise.all([
    getAuthUser(),
    getProfile(),
    getDashboardData().then(
      (data) => ({ ok: true as const, data }),
      (e: unknown) => ({ ok: false as const, message: e instanceof Error ? e.message : "Erro desconhecido" })
    ),
  ]);
  const displayName = profile?.display_name || user?.email?.split("@")[0] || "";

  if (!result.ok) return <DashboardError message={result.message} />;
  const data: DashboardData = result.data;
```
(remover o `let data` e o `try/catch` antigos; o resto da função fica igual).

`src/app/(app)/perfil/page.tsx`: trocar o import de `createClient` por `import { getAuthUser } from "@/lib/auth/user";` e o começo por:
```tsx
export default async function PerfilPage() {
  const [user, profile] = await Promise.all([getAuthUser(), getProfile()]);
  const name = profile?.display_name || user?.email?.split("@")[0] || "";
```

`src/app/(app)/admin/sugestoes/page.tsx`: trocar o import de `createClient` por `import { getAuthUser } from "@/lib/auth/user";` e o começo por:
```tsx
export default async function AdminSugestoesPage() {
  const user = await getAuthUser();
  if (!isAdminEmail(user?.email)) redirect("/");
```

- [ ] **Step 6: Rodar testes e build**

Run: `npm test`
Expected: PASS em todos.
Run: `npm run build`
Expected: sem erro de tipo nem de "server-only" importado em cliente.

- [ ] **Step 7: Conferir no dev (3001):** Dashboard mostra a saudação com o nome, os cards e a rosca como antes; Perfil mostra nome e e-mail no topo; Finanças, Tarefas e Calendário abrem sem erro no console e sem erro no log do servidor (`preview_logs`).

- [ ] **Step 8: Commit**

```bash
git add src/lib/auth/user.ts src/lib/auth/session.ts src/lib/auth/admin.ts src/lib/data/profile.ts "src/app/(app)/layout.tsx" "src/app/(app)/page.tsx" "src/app/(app)/perfil/page.tsx" "src/app/(app)/admin/sugestoes/page.tsx" scripts/desempenho.test.mjs
git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit -m "perf: sessão conferida uma vez por requisição e perfil em paralelo

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Finanças salva sem montar a tela duas vezes

**Files (Modify):** `src/components/finance/account-sheet.tsx` (só as chamadas depois de `deleteBank` e de `createBank`/`updateBank`; a do `syncPluggyItem` fica), `bill-form-sheet.tsx` (2), `card-installments.tsx`, `card-invoice-rows.tsx`, `card-manager.tsx`, `card-sheet.tsx`, `categories-rules-sheet.tsx` (3), `category-select.tsx`, `pay-bill-sheet.tsx`, `pay-invoice-sheet.tsx`, `transaction-form-sheet.tsx`, `transaction-sheet.tsx` (4), `transactions-view.tsx`, `upcoming-view.tsx` (2). Todos em `src/components/finance/`.
- Modify: `scripts/desempenho.test.mjs`

**Interfaces:**
- Consumes: as ações de `src/lib/actions/{finance,bills,review}.ts`, que chamam `revalidatePath("/financas")` e `revalidatePath("/")` no caminho de sucesso.

- [ ] **Step 1: Teste que falha.** Acrescentar em `scripts/desempenho.test.mjs` (no fim do arquivo):

```js
// Onde router.refresh() continua: fluxos raros que não dá para conferir sem mexer em
// dado real ou serviço externo (ver tabela do plano). O número é a quantidade por arquivo.
const REFRESH_PERMITIDO = {
  "src/components/auth/new-password-form.tsx": 1,
  "src/components/finance/finance-header.tsx": 1,
  "src/components/finance/import-modal.tsx": 1,
  "src/components/finance/reset-finance-sheet.tsx": 1,
  "src/components/finance/connect-bank.tsx": 1,
  "src/components/finance/pluggy-connections.tsx": 2,
  "src/components/finance/account-sheet.tsx": 1,
  "src/components/calendar/google-import-button.tsx": 1,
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL mostrando a diferença (por exemplo `transaction-sheet.tsx: 4` no atual).

- [ ] **Step 3: Antes de cada remoção, ler a ação.** Para cada chamada da lista, abrir a função da ação em `src/lib/actions/` e confirmar que o caminho de sucesso chega em `revalidate()` (ou `revalidatePath`) antes do `return`. Se alguma ação sair antes sem revalidar num caso de sucesso, manter o refresh daquele arquivo e acrescentar o arquivo em `REFRESH_PERMITIDO` com o motivo num comentário.

- [ ] **Step 4: Remover.** Em cada componente, apagar só a linha `router.refresh();`. Exemplo em `transaction-form-sheet.tsx`:
```tsx
      toast.success("Lançamento salvo.");
      close();
```
Depois de apagar todas as chamadas de um arquivo, se `router` não for mais usado nele, apagar `const router = useRouter();` e tirar `useRouter` do import de `next/navigation` (apagar o import inteiro se ficar vazio). Conferir com `rg -n "router\." <arquivo>` antes de apagar.

- [ ] **Step 5: Rodar testes e build**

Run: `npm test`
Expected: PASS.
Run: `npm run build`
Expected: sem erro (nem aviso de import não usado quebrando o build).

- [ ] **Step 6: Conferir no dev (3001), com itens "TESTE desempenho" apagados no fim:**
  1. Novo lançamento: despesa de R$ 1,00 numa conta, descrição "TESTE desempenho". A janela fecha, o toast aparece e o lançamento aparece em Lançamentos e no Resumo sem recarregar.
  2. Abrir o lançamento, mudar a descrição para "TESTE desempenho 2" e salvar: a lista atualiza.
  3. Excluir o lançamento: some da lista e o Resumo volta ao valor anterior.
  4. Próximos: nova conta a pagar "TESTE desempenho", R$ 1,00, uma vez: aparece na lista. Excluir: some.
  5. Conferir no Supabase (MCP, só leitura) que não sobrou nada: `select count(*) from transactions where description ilike 'TESTE desempenho%'` e o mesmo em `bills` → `0`.

- [ ] **Step 7: Commit**

```bash
git add src/components/finance scripts/desempenho.test.mjs
git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit -m "perf: Finanças salva sem refresh repetido

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Demais áreas salvam sem montar a tela duas vezes

**Files (Modify):** `src/components/calendar/calendar-view.tsx`, `src/components/calendar/event-modal.tsx`, `src/components/passwords/password-modal.tsx`, `src/components/passwords/passwords-view.tsx`, `src/components/profile/profile-form.tsx`, `src/components/suggestions/admin-suggestions-view.tsx` (2), `src/components/suggestions/suggestions-view.tsx` (3), `src/components/tasks/task-category-manager.tsx` (3), `src/components/tasks/task-modal.tsx`, `src/components/tasks/tasks-view.tsx` (3). Ficam: `google-import-button.tsx` e `new-password-form.tsx`.
- Modify: `scripts/desempenho.test.mjs`

**Interfaces:**
- Consumes: `REFRESH_PERMITIDO`, `refreshCount` e `permitidoEm` da Task 3; ações de `src/lib/actions/{task,calendar,password,suggestion,profile}.ts`, todas com `revalidatePath` da própria área (perfil revalida o layout inteiro).

- [ ] **Step 1: Teste que falha.** Acrescentar em `scripts/desempenho.test.mjs` (no fim do arquivo):

```js
test("App inteiro: router.refresh() só nos fluxos permitidos", () => {
  assert.deepEqual(refreshCount("src/"), REFRESH_PERMITIDO);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npm test`
Expected: FAIL mostrando os arquivos de tarefas, calendário, senhas, sugestões e perfil.

- [ ] **Step 3: Ler cada ação** (mesma regra do Step 3 da Task 3). Atenção em `tasks-view.tsx`: o reordenar é otimista (`setOrder(next)`), e a reversão no erro continua igual.

- [ ] **Step 4: Remover** as linhas `router.refresh();` e, onde `router` deixar de ser usado, o `useRouter` (em `tasks-view.tsx` o `router.replace` continua, então o hook fica).

- [ ] **Step 5: Rodar testes e build**

Run: `npm test`
Expected: PASS.
Run: `npm run build`
Expected: sem erro.

- [ ] **Step 6: Conferir no dev (3001), apagando cada item no fim:**
  1. Tarefas: nova tarefa "TESTE desempenho" aparece; marcar como concluída muda de estado; excluir some. Arrastar uma tarefa existente e soltar no mesmo lugar não muda nada.
  2. Calendário: novo evento "TESTE desempenho" amanhã aparece na grade; abrir, editar o título e salvar atualiza; excluir some.
  3. Senhas: nova senha "TESTE desempenho" (usuário e senha falsos) aparece; excluir some.
  4. Sugestões: nova sugestão "TESTE desempenho" aparece; excluir some.
  5. Perfil: salvar os dados sem mudar nada mostra o toast e o nome continua igual no menu.
  6. Conferir no Supabase (só leitura) que não sobrou nada com "TESTE desempenho" na coluna `title` de `tasks`, `events`, `passwords` e `suggestions` (`select count(*) from <tabela> where title ilike 'TESTE desempenho%'`) → `0`.

- [ ] **Step 7: Commit**

```bash
git add src/components scripts/desempenho.test.mjs
git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit -m "perf: demais áreas salvam sem refresh repetido

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Medir, registrar e preparar o merge

**Files:**
- Modify: `HANDOFF.md` (data do topo, "Estado atual" e uma seção nova da onda)
- Modify (fora do repo): `D:\SegundoCerebro\Projetos\Zênite.md`
- Restore: `.claude/launch.json`

- [ ] **Step 1: Medir de novo** no dev (3001) com o mesmo script da Task 0 (duas voltas). Registrar no ledger a base e o depois. No dev o ganho da região não aparece (o dev já fala direto com São Paulo); o esperado aqui é empate ou pequena melhora pelas esperas a menos.

- [ ] **Step 2: Varreduras**

Run: `rg "—|–" src` → nenhuma ocorrência nova em relação à `main`.
Run: `npm test` e `npm run build` → passam.

- [ ] **Step 3: Desfazer a config local de porta**

```bash
git checkout -- .claude/launch.json
git status --short
```
Expected: árvore limpa.

- [ ] **Step 4: HANDOFF.** Atualizar a data do topo para 15/12/2026, acrescentar uma linha no "Estado atual" e uma seção nova (número da onda livre na hora) com: o que mudou e por quê (medições da seção 2 do spec), arquivos, `vercel.json` com `gru1`, `getAuthUser()` como regra nova ("sessão no servidor sempre por `getAuthUser()`, nunca `auth.getUser()` direto"), a regra do `router.refresh()` com a tabela dos permitidos, os testes de guarda, a branch e os commits, sem migração. Pendências: conferir em produção depois do push (`x-vercel-id` com `gru1::gru1`, `origin_time` nos logs do Supabase, métricas da Vercel) e as melhorias fora do escopo (esqueletos, Finanças em menos ondas, JS, migração do banco, Speed Insights). Acrescentar em "Regras de ouro" a linha da sessão por `getAuthUser()`.

- [ ] **Step 5: Nota do cofre.** Em `D:\SegundoCerebro\Projetos\Zênite.md`, registrar no histórico com a data 15/12/2026 a onda de desempenho (causa medida, o que mudou, estado: branch `desempenho` aguardando OK para merge e push). Sem travessões.

- [ ] **Step 6: Commit do HANDOFF**

```bash
git add HANDOFF.md
git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit -m "docs: onda de desempenho no HANDOFF

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 7: Pedir o OK do Pedro** para mesclar `desempenho` na `main` e enviar. Depois do push e do deploy da Vercel: `curl -sI https://assistente-pessoal-v2.vercel.app/login | grep -i x-vercel-id` deve mostrar `gru1::gru1`; nos logs do Supabase, as chamadas novas da Vercel devem vir do colo `GRU` com `origin_time` abaixo de ~50 ms; `vercel metrics vercel.function_invocation.response_time_ms -e production -s 29m --group-by route` (com `MSYS_NO_PATHCONV=1` no Git Bash) para os tempos por rota.
