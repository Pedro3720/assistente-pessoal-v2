# Painel do celular (chave e rota de leitura) - plano de implementação

> **Para quem executar:** SUB-SKILL: superpowers:executing-plans, em modo misto (aqui no chat, testes e commit por tarefa, uma revisão única no fim pelo agente `revisor-final`).

**Objetivo:** o TelaDois lê os compromissos de hoje e as tarefas pendentes com uma chave só de leitura, criada e cancelada no Perfil.

**Arquitetura:** a tabela `panel_keys` guarda só o SHA-256 da chave. `GET /api/painel` acha a conta pela chave e devolve o mínimo. A leitura fica em `src/lib/panel/service.ts`, que recebe o cliente do banco e por isso é testável. O outro lado (PC e celular) está no plano `2026-12-22-etapa-7d2-meu-dia.md` do repositório TelaDois.

**Tecnologia:** Next.js 16, Supabase, `node --test`.

## Restrições globais

- Chave de 256 bits aleatórios; o banco guarda só o SHA-256; uma por conta; mostrada uma vez.
- A chave só abre `GET /api/painel`. Chave errada ou cancelada: 401. Falha do banco: 503, nunca 401 (o PC apaga os dados no 401).
- Resposta: só título, início, fim e dia inteiro dos compromissos de hoje; título, prioridade e prazo de até 4 tarefas; total de pendentes.
- Títulos e chave nunca vão para o registro. `Cache-Control: no-store`.
- Datas no fuso de São Paulo, por `src/lib/dates.ts`. Nunca usar travessões em texto visível.
- Migração (`supabase db push --remote`) e publicação (merge na `main`) só com o OK do Pedro.
- Antes de rotas, ler os guias em `node_modules/next/dist/docs/`. Prévia do cartão aprovada antes de escrever o componente.

---

### Tarefa 1: regra do dia e chave

**Arquivos:** criar `src/lib/calendar/occurs.ts`, `src/lib/panel/key.ts`, `src/lib/panel/day.ts`; modificar `src/lib/push/reminders.ts`; teste `scripts/painel.test.mjs`.

**Produz:** `occursOn(repeat, baseDate, day)`; `newPanelKey()`, `hashPanelKey(key)`, `bearerKey(header): string | null`; `buildPanelDay(events, tasks, today): PanelDay`.

- [ ] **Passo 1: teste que falha** (`scripts/painel.test.mjs`)

```js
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
```

- [ ] **Passo 2:** `node --import ./scripts/ts-hooks.mjs --test scripts/painel.test.mjs`. Esperado: falha (módulos não existem).

- [ ] **Passo 3: código**

`src/lib/calendar/occurs.ts`: mover de `src/lib/push/reminders.ts`, sem mudar a lógica, `weekdayOf`, `lastDayOfMonth` e `occursOn` (só esta exportada, com `import type { EventRepeat } from "@/types/calendar"`). Em `reminders.ts`, apagar as três e importar `occursOn` de `@/lib/calendar/occurs`.

`src/lib/panel/key.ts`:

```ts
import { createHash, randomBytes } from "node:crypto";

/** Chave do painel do celular: 256 bits, 43 caracteres. O banco guarda só o hash. */
export function newPanelKey(): string {
  return randomBytes(32).toString("base64url");
}

export function hashPanelKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** A chave de "Authorization: Bearer <chave>", ou null fora do formato. */
export function bearerKey(header: string | null): string | null {
  return header?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1] ?? null;
}
```

`src/lib/panel/day.ts`:

```ts
import { occursOn } from "@/lib/calendar/occurs";
import { composeSP, spDateParts } from "@/lib/dates";
import type { CalendarEvent } from "@/types/calendar";
import type { Task } from "@/types/task";

export type PanelEventRow = Pick<CalendarEvent, "title" | "starts_at" | "ends_at" | "all_day" | "repeat">;
export type PanelTaskRow = Pick<Task, "title" | "priority" | "due_on">;

export interface PanelDay {
  date: string; // YYYY-MM-DD em São Paulo
  events: { title: string; start: string; end: string | null; allDay: boolean }[];
  tasks: { title: string; priority: Task["priority"]; dueOn: string | null }[];
  taskCount: number;
}

const MAX_TASKS = 4;

/** O dia do painel do celular: só o que aparece na tela. As tarefas chegam na ordem do Zênite. */
export function buildPanelDay(events: PanelEventRow[], tasks: PanelTaskRow[], today: string): PanelDay {
  const todays = events.flatMap((e) => {
    const { date, time } = spDateParts(e.starts_at);
    if (!occursOn(e.repeat, date, today)) return [];
    const start = composeSP(today, time);
    const length = e.ends_at ? new Date(e.ends_at).getTime() - new Date(e.starts_at).getTime() : 0;
    const end = length > 0 ? new Date(new Date(start).getTime() + length).toISOString() : null;
    return [{ title: e.title, start, end, allDay: e.all_day }];
  });
  todays.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.localeCompare(b.start));

  const rank = (t: PanelTaskRow) =>
    t.due_on && t.due_on < today ? 0 : t.due_on === today ? 1 : t.priority === "high" ? 2 : 3;
  const sorted = [...tasks].sort((a, b) => rank(a) - rank(b)); // sort é estável: mantém a ordem do Zênite

  return {
    date: today,
    events: todays,
    tasks: sorted.slice(0, MAX_TASKS).map((t) => ({ title: t.title, priority: t.priority, dueOn: t.due_on })),
    taskCount: tasks.length,
  };
}
```

- [ ] **Passo 4:** `npm test`. Esperado: tudo passa.
- [ ] **Passo 5:** commit `feat(painel): regra do dia e chave do painel do celular`.

### Tarefa 2: tabela, leitura e rota

**Arquivos:** criar `supabase/migrations/20260701000032_panel_keys.sql`, `src/lib/panel/service.ts`, `src/app/api/painel/route.ts`; modificar `src/lib/supabase/middleware.ts`, `src/lib/ratelimit.ts`; teste `scripts/painel-servico.test.mjs`.

**Consome:** Tarefa 1. **Produz:** `readPanel(db, key, now): Promise<{ status: 200 | 401 | 503; body: PanelDay | { error: string } }>`.

- [ ] **Passo 1: teste que falha** (`scripts/painel-servico.test.mjs`), com um banco em memória que aplica os filtros de verdade, para provar a separação entre contas:

```js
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
```

- [ ] **Passo 2:** rodar e ver falhar.
- [ ] **Passo 3: código**

Migração:

```sql
-- ============================================================
-- Assistente Pessoal v2, migração 0032: chave do painel do celular
-- Só o SHA-256 da chave fica no banco. Uma chave por conta; apagar a linha cancela.
-- ============================================================
create table if not exists public.panel_keys (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  key_hash     text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);

alter table public.panel_keys enable row level security;
drop policy if exists "own_rows" on public.panel_keys;
create policy "own_rows" on public.panel_keys for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

notify pgrst, 'reload schema';
```

`src/lib/panel/service.ts`:

```ts
import type { SupabaseClient } from "@supabase/supabase-js";
import { composeSP, spDateParts } from "@/lib/dates";
import { buildPanelDay, type PanelDay, type PanelEventRow, type PanelTaskRow } from "./day";
import { hashPanelKey } from "./key";

type Reply = { status: 200; body: PanelDay } | { status: 401 | 503; body: { error: string } };

const UNAUTHORIZED: Reply = { status: 401, body: { error: "chave inválida" } };
const UNAVAILABLE: Reply = { status: 503, body: { error: "indisponível" } };
const EVENT_COLUMNS = "title, starts_at, ends_at, all_day, repeat";

/**
 * O dia da conta dona da chave. `db` é o cliente admin (ignora o RLS), então toda leitura filtra por user_id.
 * Falha do banco nunca vira 401: no 401 o PC apaga os dados e pede um código novo.
 */
export async function readPanel(db: SupabaseClient, key: string | null, now: Date): Promise<Reply> {
  if (!key) return UNAUTHORIZED;
  const keyHash = hashPanelKey(key);
  const owner = await db.from("panel_keys").select("user_id").eq("key_hash", keyHash).maybeSingle();
  if (owner.error) return UNAVAILABLE;
  if (!owner.data) return UNAUTHORIZED;

  const userId = owner.data.user_id as string;
  const today = spDateParts(now.toISOString()).date;
  const dayEnd = `${today}T23:59:59.999-03:00`;
  const [single, repeating, tasks] = await Promise.all([
    db.from("events").select(EVENT_COLUMNS).eq("user_id", userId).eq("repeat", "none")
      .gte("starts_at", composeSP(today, "00:00")).lte("starts_at", dayEnd),
    db.from("events").select(EVENT_COLUMNS).eq("user_id", userId).neq("repeat", "none").lte("starts_at", dayEnd),
    db.from("tasks").select("title, priority, due_on").eq("user_id", userId).neq("status", "completed")
      .order("position", { ascending: true }).order("created_at", { ascending: false }),
  ]);
  if (single.error || repeating.error || tasks.error) return UNAVAILABLE;

  await db.from("panel_keys").update({ last_used_at: now.toISOString() }).eq("key_hash", keyHash);
  const events = [...(single.data ?? []), ...(repeating.data ?? [])] as PanelEventRow[];
  return { status: 200, body: buildPanelDay(events, (tasks.data ?? []) as PanelTaskRow[], today) };
}
```

`src/app/api/painel/route.ts`:

```ts
import { NextResponse, type NextRequest } from "next/server";
import { bearerKey } from "@/lib/panel/key";
import { readPanel } from "@/lib/panel/service";
import { clientIp, rateLimitOk } from "@/lib/ratelimit";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Dia de hoje para o painel do celular (TelaDois). Só leitura; a chave é criada no Perfil. */
export async function GET(req: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (!(await rateLimitOk("panelRead", await clientIp()))) {
    return NextResponse.json({ error: "muitos pedidos" }, { status: 429, headers });
  }
  const { status, body } = await readPanel(createAdminClient(), bearerKey(req.headers.get("authorization")), new Date());
  return NextResponse.json(body, { status, headers });
}
```

Em `ratelimit.ts`: `| "panelRead" // leitura do painel do celular (por IP)` em `LimitName` e `panelRead: { tokens: 60, window: "60 s" },` em `CONFIG`. Em `middleware.ts`: acrescentar `"/api/painel"` a `PUBLIC_PREFIXES` e explicar no comentário que ela se protege com a própria chave.

- [ ] **Passo 4:** `npm test` e `npm run build`. Esperado: tudo passa e `/api/painel` aparece nas rotas.
- [ ] **Passo 5:** commit `feat(painel): rota de leitura do painel do celular, com chave própria`.

### Tarefa 3: cartão no Perfil

**Arquivos:** criar `src/lib/actions/panel.ts`, `src/lib/data/panel.ts`, `src/components/profile/panel-key.tsx`; modificar `src/app/(app)/perfil/page.tsx`. Usar a skill `frontend-design` e a prévia aprovada.

**Consome:** `newPanelKey`, `hashPanelKey`. **Produz:** código `https://<endereço>/api/painel#<chave>` (o que vem depois do `#` nunca é enviado a um servidor).

- [ ] **Passo 1: código**

`src/lib/actions/panel.ts`:

```ts
"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { hashPanelKey, newPanelKey } from "@/lib/panel/key";

/** Cria a chave (ou troca a que existe) e a devolve: é a única vez em que ela aparece. */
export async function createPanelKey(): Promise<string> {
  const { supabase, userId } = await requireUser();
  const key = newPanelKey();
  const { error } = await supabase
    .from("panel_keys")
    .upsert({ user_id: userId, key_hash: hashPanelKey(key), created_at: new Date().toISOString(), last_used_at: null });
  if (error) throw new Error(error.message);
  revalidatePath("/perfil");
  return key;
}

export async function revokePanelKey(): Promise<void> {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("panel_keys").delete().eq("user_id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/perfil");
}
```

`src/lib/data/panel.ts`:

```ts
import { createClient } from "@/lib/supabase/server";

export interface PanelKeyInfo { created_at: string; last_used_at: string | null }

/** Datas da chave, nunca o hash. Sem chave ou sem a migração 0032: null. */
export async function getPanelKey(): Promise<PanelKeyInfo | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("panel_keys").select("created_at, last_used_at").maybeSingle();
  if (error) {
    console.error("getPanelKey falhou:", error.message);
    return null;
  }
  return data as PanelKeyInfo | null;
}
```

`src/components/profile/panel-key.tsx`:

```tsx
"use client";

import { useState, useTransition } from "react";
import { Copy, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { GLASS_FIELD, HERO_GLASS, HERO_SOLID, useConfirm } from "@/components/immersive";
import { createPanelKey, revokePanelKey } from "@/lib/actions/panel";
import type { PanelKeyInfo } from "@/lib/data/panel";
import { formatDateBR, spDateParts } from "@/lib/dates";

const when = (iso: string) => {
  const { date, time } = spDateParts(iso);
  return `${formatDateBR(date)} às ${time}`;
};

export function PanelKey({ info }: { info: PanelKeyInfo | null }) {
  const confirm = useConfirm();
  const [code, setCode] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const create = () =>
    start(async () => {
      if (info && !(await confirm({ title: "Trocar o código?", message: "O código atual para de funcionar na hora.", confirmLabel: "Trocar" }))) return;
      try {
        setCode(`${window.location.origin}/api/painel#${await createPanelKey()}`);
      } catch {
        toast.error("Não deu para criar o código. Tente de novo.");
      }
    });

  const revoke = () =>
    start(async () => {
      if (!(await confirm({ title: "Cancelar o código?", message: "O celular deixa de mostrar seus compromissos e tarefas.", confirmLabel: "Cancelar código", tone: "danger" }))) return;
      try {
        await revokePanelKey();
        setCode(null);
        toast.success("Código cancelado.");
      } catch {
        toast.error("Não deu para cancelar. Tente de novo.");
      }
    });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code!);
      toast.success("Código copiado.");
    } catch {
      toast.error("Não deu para copiar. Selecione o código e copie.");
    }
  };

  return (
    <div className="space-y-4">
      {code ? (
        <div className="space-y-2">
          <label htmlFor="panel-code" className="text-sm font-medium">Seu código</label>
          <div className="flex gap-2">
            <input id="panel-code" readOnly value={code} onFocus={(e) => e.target.select()} className={GLASS_FIELD} />
            <button type="button" onClick={copy} className={HERO_SOLID}><Copy className="h-4 w-4" /> Copiar</button>
          </div>
          <p className="text-sm text-white/65">Cole no TelaDois, em Painel do celular. Por segurança, ele não aparece de novo.</p>
        </div>
      ) : (
        info && (
          <p className="text-sm text-white/65">
            Código criado em {when(info.created_at)}. {info.last_used_at ? `Último uso em ${when(info.last_used_at)}.` : "Ainda não foi usado."}
          </p>
        )
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={create} disabled={busy} className={info || code ? HERO_GLASS : HERO_SOLID}>
          <Smartphone className="h-4 w-4" /> {info || code ? "Trocar código" : "Gerar código"}
        </button>
        {(info || code) && (
          <button type="button" onClick={revoke} disabled={busy} className={HERO_GLASS}>Cancelar código</button>
        )}
      </div>
    </div>
  );
}
```

Na página do Perfil: `const [user, profile, panelKey] = await Promise.all([getAuthUser(), getProfile(), getPanelKey()]);` e, depois de "Notificações", um `Reveal` com `<GlassCard title="Painel do celular">`, o texto "Mostre os compromissos de hoje e as tarefas pendentes no celular ao lado do PC, pelo TelaDois. Só leitura." e `<PanelKey info={panelKey} />`.

- [ ] **Passo 2:** `npm test`, `npm run lint`, `npm run build`; conferir que não entrou travessão em `src`.
- [ ] **Passo 3:** commit `feat(painel): código do painel do celular no Perfil`.

### Tarefa 4: revisão, migração e publicação

- [ ] **Passo 1:** revisão única pelo `revisor-final`, junto com o plano do TelaDois; conferir e corrigir os achados.
- [ ] **Passo 2:** registrar no `HANDOFF.md` e fazer commit.
- [ ] **Passo 3 (OK do Pedro):** `supabase migration list --remote` e `supabase db push --remote`, conferindo que só a 0032 está pendente.
- [ ] **Passo 4 (OK do Pedro):** merge na `main` e push, que publica na Vercel.
- [ ] **Passo 5:** no ar, sem chave e com chave inventada: 401 em JSON, sem redirecionar para o login. O Pedro gera o código no Perfil e cola no TelaDois; o código não é lido nem repetido na conversa.
