# Onda 23: áreas no padrão imersivo, plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Levar o visual do Dashboard da Onda 22 (título grande, vidro `imm-glass`, faixa de resumo, pílulas) para Tarefas, Calendário, Senhas, Sugestões (e admin), Perfil e as 4 telas de entrada, sem mudar nenhuma função.

**Architecture:** Peças novas em `src/components/immersive/`, tiradas do Dashboard, que passa a usá-las (prova de fidelidade). Cada área troca o cabeçalho, os filtros, os cards e as linhas por essas peças e ganha uma faixa de resumo calculada dos dados que já carrega (o Calendário reaproveita `getEventsForMonth` quando precisa do mês atual ou do seguinte). Telas de entrada usam o mesmo `BackgroundLayer` com `DEFAULT_APPEARANCE`.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, lucide-react, `next-view-transitions` (`Link`), GSAP (`Reveal`), motion (`Pressable`).

Spec: `docs/superpowers/specs/2026-12-07-onda23-areas-imersivas-design.md`.

## Global Constraints

- Texto visível ao usuário em português, **sem travessão (U+2014) nem meia-risca (U+2013)**. Antes de cada commit: `rg "—|–" src` não pode mostrar texto de UI novo.
- **Não tocar**: `src/app/(app)/financas/**`, `src/components/finance/**`, `src/components/ui/modal.tsx`, e as peças `src/components/ui/{panel-header,segmented,data-table,meter}.tsx`.
- **Nenhuma função muda**: criar, editar, excluir, filtrar, arrastar, revelar e copiar senha, cofre com Face ID, importação do Google e envio de sugestão continuam iguais.
- Sem migração e sem consulta nova ao banco (exceção do Calendário descrita na Task 3).
- Vidro: `imm-glass` (já existe em `globals.css`). Só o card externo tem `backdrop-filter`; linhas internas não. Pílulas e botões em pílula sobre a foto podem ter `backdrop-blur-md`, como no Dashboard.
- Paleta de texto sobre vidro: `text-white`, secundário `text-white/60` a `text-white/70`, nunca `text-muted-foreground`/`text-foreground`/`bg-accent`/`border-border` nas telas tocadas.
- Ação principal = pílula branca (`bg-white text-[#0B1220]`); secundárias = pílula de vidro.
- Container das áreas: `mx-auto max-w-5xl space-y-5 text-white md:space-y-6` (igual ao Dashboard); Perfil usa `max-w-3xl`.
- Validação: `npm run build` (não há testes; `npm run lint` tem bug antigo, ignorar). Conferência visual no navegador é feita pelo controlador.
- Commit: `git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "..."`, mensagem terminando com linha em branco e `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Sem push.

---

### Task 1: Peças da base e Dashboard usando-as

**Files:**
- Create: `src/components/immersive/page-hero.tsx`, `hero-action.tsx`, `stat-strip.tsx`, `glass-card.tsx`, `pill-tabs.tsx`, `list-row.tsx`, `date-tile.tsx`, `glass-empty.tsx`, `glass-error.tsx`, `search-field.tsx`, `index.ts` (todos em `src/components/immersive/`)
- Modify: `src/app/(app)/page.tsx`

**Interfaces (Produces, usados nas Tasks 2 a 7):**
- `PageHero({ title: string; status?: ReactNode; eyebrow?: ReactNode; actions?: ReactNode })`
- `HeroAction({ icon?: LucideIcon; children: ReactNode; variant?: "glass" | "solid"; href?: string; onClick?: () => void; disabled?: boolean; title?: string; className?: string })`, constantes `HERO_GLASS`, `HERO_SOLID` (strings de classe)
- `StatStrip({ cols?: 3 | 4; children })`, `StatCard({ icon: LucideIcon; label: string; value: number | string; hint?: string; currency?: boolean; tone?: string; href?: string; onClick?: () => void; active?: boolean })`
- `GlassCard({ title?: ReactNode; headerRight?: ReactNode; body?: "list" | "padded" | "none"; className?: string; children })`, `CardLink({ href: string; children })`
- `PillTabs<T>({ items: { value: T; label: string; count?: number; color?: string }[]; value: T; onChange: (v: T) => void; label: string })`
- `ListRow({ leading?: ReactNode; title: ReactNode; meta?: ReactNode; trailing?: ReactNode; onClick?: () => void; href?: string; className?: string })`, constante `ROW`
- `DateTile({ date: string })`, função `weekdayShort(date: string): string`
- `GlassEmpty({ lottie: string; text: string; action?: ReactNode })`
- `GlassError({ title: string; heading: string; message: string; children?: ReactNode })`
- `SearchField(props: InputHTMLAttributes<HTMLInputElement>)`, constante `GLASS_FIELD`

- [ ] **Step 1: Criar `src/components/immersive/page-hero.tsx`**

```tsx
import type { ReactNode } from "react";

/** Topo das áreas no padrão do Dashboard: título grande, linha de estado e ações à direita. */
export function PageHero({
  title,
  status,
  eyebrow,
  actions,
}: {
  title: string;
  status?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 [text-shadow:0_2px_18px_rgb(0_0_0/0.35)]">
      <div className="min-w-0">
        {eyebrow && <p className="text-sm font-medium text-white/85 md:text-base">{eyebrow}</p>}
        <h1 className="text-5xl font-bold leading-none tracking-tighter text-white md:text-7xl">{title}</h1>
        {status && <p className="mt-2 text-lg font-medium text-white/90 md:text-xl">{status}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 [text-shadow:none]">{actions}</div>}
    </div>
  );
}
```

- [ ] **Step 2: Criar `src/components/immersive/hero-action.tsx`**

```tsx
import type { ReactNode } from "react";
import { Link } from "next-view-transitions";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const BASE = "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm transition-colors disabled:opacity-60";
export const HERO_GLASS = cn(BASE, "border border-white/20 bg-white/10 font-medium text-white backdrop-blur-md hover:bg-white/20");
export const HERO_SOLID = cn(BASE, "bg-white font-semibold text-[#0B1220] hover:bg-white/90");

/** Pílula do topo: "glass" para ações secundárias, "solid" (branca) para a principal. */
export function HeroAction({
  icon: Icon,
  children,
  variant = "glass",
  href,
  onClick,
  disabled,
  title,
  className,
}: {
  icon?: LucideIcon;
  children: ReactNode;
  variant?: "glass" | "solid";
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  className?: string;
}) {
  const cls = cn(variant === "solid" ? HERO_SOLID : HERO_GLASS, className);
  const inner = (
    <>
      {Icon && <Icon className="h-4 w-4" />}
      {children}
    </>
  );
  if (href?.startsWith("#")) {
    return (
      <a href={href} className={cls} title={title}>
        {inner}
      </a>
    );
  }
  if (href) {
    return (
      <Link href={href} className={cls} title={title}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cls} title={title}>
      {inner}
    </button>
  );
}
```

- [ ] **Step 3: Criar `src/components/immersive/stat-strip.tsx`**

```tsx
import type { ReactNode } from "react";
import { Link } from "next-view-transitions";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/effects/reveal";
import { Pressable } from "@/components/effects/pressable";
import { AnimatedNumber } from "@/components/effects/animated-number";

/** Faixa de resumo do topo das áreas (mesmo bloco dos indicadores do Dashboard). */
export function StatStrip({ cols = 4, children }: { cols?: 3 | 4; children: ReactNode }) {
  return (
    <Reveal stagger y={0} className={cn("grid grid-cols-2 gap-3", cols === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4")}>
      {children}
    </Reveal>
  );
}

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  currency,
  tone = "text-white",
  href,
  onClick,
  active,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  hint?: string;
  currency?: boolean;
  tone?: string;
  href?: string;
  onClick?: () => void;
  active?: boolean;
}) {
  const cls = cn(
    "imm-glass flex h-full w-full flex-col gap-4 rounded-3xl p-4 text-left md:p-5",
    active && "ring-2 ring-white/70"
  );
  const body = (
    <>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/12">
        <Icon className="h-4 w-4 text-white" strokeWidth={1.8} />
      </span>
      <div className="min-w-0">
        {typeof value === "number" ? (
          <AnimatedNumber
            value={value}
            currency={currency}
            className={cn("block text-xl font-semibold leading-none tracking-tight md:text-2xl", tone)}
          />
        ) : (
          <span className={cn("block truncate text-base font-semibold leading-tight md:text-lg", tone)}>{value}</span>
        )}
        <p className="mt-1.5 text-xs text-white/65">{label}</p>
        {hint && <p className="mt-0.5 truncate text-xs text-white/50">{hint}</p>}
      </div>
    </>
  );
  return (
    <Pressable hoverScale={1}>
      {href ? (
        <Link href={href} className={cls}>{body}</Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} aria-pressed={active} className={cls}>{body}</button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </Pressable>
  );
}
```

- [ ] **Step 4: Criar `src/components/immersive/glass-card.tsx`**

```tsx
import type { ReactNode } from "react";
import { Link } from "next-view-transitions";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const TITLE = "text-base font-bold tracking-tight text-white";

/** Card de vidro do Dashboard. body: "list" (linhas), "padded" (conteúdo livre) ou "none". */
export function GlassCard({
  title,
  headerRight,
  body = "padded",
  className,
  children,
}: {
  title?: ReactNode;
  headerRight?: ReactNode;
  body?: "list" | "padded" | "none";
  className?: string;
  children: ReactNode;
}) {
  const hasHeader = Boolean(title || headerRight);
  const bodyCls =
    body === "list"
      ? cn("space-y-1 px-3 pb-3", !hasHeader && "pt-3")
      : body === "padded"
        ? cn("px-5 pb-5", hasHeader ? "pt-2" : "pt-5")
        : "";
  return (
    <div className={cn("imm-glass overflow-hidden rounded-3xl text-white", className)}>
      {hasHeader && (
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
          {title && (
            <h2 className={TITLE} style={{ fontFamily: "var(--font-display)" }}>
              {title}
            </h2>
          )}
          {headerRight}
        </div>
      )}
      <div className={bodyCls}>{children}</div>
    </div>
  );
}

export function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-1 text-xs text-white/60 hover:text-white">
      {children} <ArrowRight className="h-3 w-3" />
    </Link>
  );
}
```

- [ ] **Step 5: Criar `src/components/immersive/pill-tabs.tsx`**

```tsx
"use client";

import { cn } from "@/lib/utils";

export type Pill<T> = { value: T; label: string; count?: number; color?: string };

/** Filtros em pílula de vidro; a ativa fica branca. Rola para o lado no celular. */
export function PillTabs<T extends string | number | null>({
  items,
  value,
  onChange,
  label,
}: {
  items: Pill<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] md:flex-wrap md:overflow-visible"
    >
      {items.map((it) => {
        const on = it.value === value;
        return (
          <button
            key={String(it.value)}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(it.value)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
              on
                ? "bg-white text-[#0B1220]"
                : "border border-white/15 bg-white/10 text-white/80 backdrop-blur-md hover:bg-white/20"
            )}
          >
            {it.color && <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: it.color }} />}
            {it.label}
            {it.count !== undefined && <span className="opacity-60">({it.count})</span>}
          </button>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 6: Criar `src/components/immersive/list-row.tsx`**

```tsx
"use client";

import type { ReactNode } from "react";
import { Link } from "next-view-transitions";
import { cn } from "@/lib/utils";

/** Classe da linha (sem vidro próprio), para linhas que precisam de wrapper próprio (ex.: arrastar). */
export const ROW = "flex items-center gap-3 rounded-2xl px-2 py-2.5 text-white transition-colors hover:bg-white/10";

export function ListRow({
  leading,
  title,
  meta,
  trailing,
  onClick,
  href,
  className,
}: {
  leading?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
  href?: string;
  className?: string;
}) {
  const inner = (
    <>
      {leading}
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{title}</div>
        {meta && <div className="mt-0.5 text-xs text-white/60">{meta}</div>}
      </div>
      {trailing && (
        <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {trailing}
        </div>
      )}
    </>
  );
  if (href) {
    return (
      <Link href={href} className={cn(ROW, className)}>
        {inner}
      </Link>
    );
  }
  if (onClick) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        }}
        className={cn(ROW, "cursor-pointer", className)}
      >
        {inner}
      </div>
    );
  }
  return <div className={cn(ROW, "hover:bg-transparent", className)}>{inner}</div>;
}
```

- [ ] **Step 7: Criar `src/components/immersive/date-tile.tsx`**

```tsx
const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** "Seg", "Ter"... de uma data YYYY-MM-DD (sem fuso, pela própria data). */
export function weekdayShort(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** Bloco de data do Dashboard: dia da semana pequeno e número. */
export function DateTile({ date }: { date: string }) {
  return (
    <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-white/12 leading-none">
      <span className="text-[9px] font-semibold uppercase text-white/60">{weekdayShort(date)}</span>
      <span className="mt-0.5 text-base font-bold">{Number(date.split("-")[2])}</span>
    </div>
  );
}
```

- [ ] **Step 8: Criar `src/components/immersive/glass-empty.tsx`, `glass-error.tsx` e `search-field.tsx`**

```tsx
// glass-empty.tsx
import type { ReactNode } from "react";
import { EmptyState } from "@/components/effects/empty-state";

/** Estado vazio dentro de um GlassCard: animação (se existir o arquivo), frase e ação opcional. */
export function GlassEmpty({ lottie, text, action }: { lottie: string; text: string; action?: ReactNode }) {
  return (
    <EmptyState lottie={lottie} className="px-6 py-10">
      <p className="text-center text-sm text-white/70">{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </EmptyState>
  );
}
```

```tsx
// glass-error.tsx
import type { ReactNode } from "react";
import { PageHero } from "./page-hero";

/** Erro de carregamento de uma área: topo normal e card de vidro com a mensagem em âmbar. */
export function GlassError({
  title,
  heading,
  message,
  children,
}: {
  title: string;
  heading: string;
  message: string;
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-5xl space-y-5 text-white md:space-y-6">
      <PageHero title={title} />
      <div className="imm-glass rounded-3xl p-6 text-sm">
        <p className="font-semibold text-amber-300">{heading}</p>
        <p className="mt-1 font-mono text-xs text-white/70">{message}</p>
        {children && <div className="mt-3 text-white/80">{children}</div>}
      </div>
    </div>
  );
}
```

```tsx
// search-field.tsx
import type { InputHTMLAttributes } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** Campo de vidro (busca, formulários das áreas e das telas de entrada). */
export const GLASS_FIELD =
  "w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm text-white placeholder:text-white/50 backdrop-blur-md outline-none transition-colors focus:border-white/40";

export function SearchField({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative">
      <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60" />
      <input {...props} className={cn(GLASS_FIELD, "pl-10", className)} />
    </div>
  );
}
```

- [ ] **Step 9: Criar `src/components/immersive/index.ts`**

```ts
export { PageHero } from "./page-hero";
export { HeroAction, HERO_GLASS, HERO_SOLID } from "./hero-action";
export { StatStrip, StatCard } from "./stat-strip";
export { GlassCard, CardLink } from "./glass-card";
export { PillTabs, type Pill } from "./pill-tabs";
export { ListRow, ROW } from "./list-row";
export { DateTile, weekdayShort } from "./date-tile";
export { GlassEmpty } from "./glass-empty";
export { GlassError } from "./glass-error";
export { SearchField, GLASS_FIELD } from "./search-field";
```

- [ ] **Step 10: Dashboard (`src/app/(app)/page.tsx`) passa a usar as peças, sem mudar a tela**

Trocas exatas (o resto do arquivo fica igual):

1. Imports: remover `Reveal`? Não, ele continua no topo e na semana. Remover os imports de `AnimatedNumber`? Não, continua em Finanças do mês. Remover `Pressable`, `EmptyState` e `ArrowRight` (passam a vir das peças) e acrescentar:
```tsx
import { HeroAction, StatStrip, StatCard, GlassCard, CardLink, ListRow, DateTile, GlassEmpty, GlassError, weekdayShort } from "@/components/immersive";
```
2. Apagar a constante `WD` e a função `weekdayOf`; trocar todas as chamadas `weekdayOf(` por `weekdayShort(`.
3. As duas pílulas do topo:
```tsx
<HeroAction href="/calendario" icon={Plus}>Evento</HeroAction>
<HeroAction href="/tarefas" icon={Plus} variant="solid">Nova tarefa</HeroAction>
<BackgroundButton />
```
4. O bloco `{/* indicadores, só valores */}` inteiro vira:
```tsx
<StatStrip>
  {stats.map((s) => (
    <StatCard key={s.label} icon={s.icon} label={s.label} value={s.value} currency={s.currency} href={s.href} tone={s.tone} />
  ))}
</StatStrip>
```
5. O card "Próximos eventos" vira:
```tsx
<GlassCard title="Próximos eventos" headerRight={<CardLink href="/calendario">Ver todos</CardLink>} body="list" className="lg:col-span-3">
  {data.upcoming.length === 0 ? (
    <GlassEmpty lottie="/lottie/empty-events.lottie" text="Nenhum evento próximo." />
  ) : (
    data.upcoming.map((o) => (
      <ListRow
        key={o.key}
        leading={<DateTile date={o.date} />}
        title={o.event.title}
        meta={`${dayLabel(o.date)} · ${o.time}`}
        trailing={<span className="h-2 w-2 rounded-full" style={{ backgroundColor: o.event.color }} />}
      />
    ))
  )}
</GlassCard>
```
6. O card "Tarefas pendentes": trocar o `div.imm-glass` externo e o cabeçalho por
`<GlassCard title="Tarefas pendentes" headerRight={<CardLink href="/tarefas">Ver todas</CardLink>} body="list">`, o `EmptyState` por `<GlassEmpty lottie="/lottie/empty-tasks.lottie" text="Nada pendente por aqui." />`, e manter os `Link` das tarefas como estão (só a classe `hover:bg-white/8` vira `hover:bg-white/10`).
7. `DashboardError` vira:
```tsx
function DashboardError({ message }: { message: string }) {
  return (
    <GlassError title="Seu painel" heading="Não foi possível montar o painel." message={message}>
      O painel lê as tabelas de Finanças, Calendário e Tarefas. Verifique se as três migrações já foram rodadas no
      SQL Editor do Supabase.
    </GlassError>
  );
}
```
8. A constante `TITLE` continua só se ainda for usada (Finanças do mês usa); se não for, apague.

- [ ] **Step 11: Build**

Run: `npm run build`
Expected: termina com a tabela de rotas, sem erro de tipo.

- [ ] **Step 12: Commit**

```bash
git add src/components/immersive "src/app/(app)/page.tsx"
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(ui): pecas imersivas da Onda 23 e Dashboard usando-as"
```

---

### Task 2: Tarefas

**Files:**
- Create: `src/lib/tasks/summary.ts`
- Modify: `src/components/tasks/tasks-view.tsx`, `src/app/(app)/tarefas/page.tsx`

**Interfaces:** Consumes as peças da Task 1. Produces `taskSummary(tasks: Task[], today: string): TaskSummary` e `taskStatusLine(s: TaskSummary): string`.

- [ ] **Step 1: Criar `src/lib/tasks/summary.ts`**

```ts
import type { Task } from "@/types/task";

export type TaskSummary = { pending: number; inProgress: number; overdue: number; completed: number };

/** Atrasada = não concluída e com data antes de hoje (hoje em Brasília, YYYY-MM-DD). */
export function isOverdue(t: Task, today: string): boolean {
  return t.status !== "completed" && t.due_on !== null && t.due_on < today;
}

export function taskSummary(tasks: Task[], today: string): TaskSummary {
  return {
    pending: tasks.filter((t) => t.status === "pending").length,
    inProgress: tasks.filter((t) => t.status === "in_progress").length,
    overdue: tasks.filter((t) => isOverdue(t, today)).length,
    completed: tasks.filter((t) => t.status === "completed").length,
  };
}

export function taskStatusLine(s: TaskSummary): string {
  if (s.pending === 0 && s.inProgress === 0) return "Tudo em dia";
  const p = s.pending === 1 ? "1 pendente" : `${s.pending} pendentes`;
  if (s.overdue === 0) return p;
  return `${p}, ${s.overdue === 1 ? "1 atrasada" : `${s.overdue} atrasadas`}`;
}
```

- [ ] **Step 2: Filtro "atrasadas" e resumo no `tasks-view.tsx`**

- `type Filter = "all" | TaskStatus | "overdue";` (`FILTERS` continua com as 4 pílulas de hoje).
- `const summary = useMemo(() => taskSummary(order, today), [order, today]);`
- No `shown`: `let list = filter === "all" ? order : filter === "overdue" ? order.filter((t) => isOverdue(t, today)) : order.filter((t) => t.status === filter);`
- `const pick = (f: Filter) => setFilter((cur) => (cur === f ? "all" : f));`
- `counts` continua igual (é usado nas pílulas).

- [ ] **Step 3: Trocar o topo e os filtros**

O `return` passa a começar assim (o bloco antigo do cabeçalho e as duas fileiras de filtros saem):

```tsx
<div className="mx-auto max-w-5xl space-y-5 text-white md:space-y-6">
  <Reveal>
    <PageHero
      title="Tarefas"
      status={taskStatusLine(summary)}
      actions={
        <>
          <HeroAction icon={Tags} onClick={() => setManageOpen(true)}>Categorias</HeroAction>
          <BackgroundButton />
          <HeroAction icon={Plus} variant="solid" onClick={() => { setEditing(null); setModalOpen(true); }}>
            Nova tarefa
          </HeroAction>
        </>
      }
    />
  </Reveal>

  <StatStrip>
    <StatCard icon={ListTodo} label="Pendentes" value={summary.pending} onClick={() => pick("pending")} active={filter === "pending"} />
    <StatCard icon={Loader} label="Em andamento" value={summary.inProgress} onClick={() => pick("in_progress")} active={filter === "in_progress"} />
    <StatCard icon={AlarmClock} label="Atrasadas" value={summary.overdue} tone={summary.overdue > 0 ? "text-red-300" : "text-white"} onClick={() => pick("overdue")} active={filter === "overdue"} />
    <StatCard icon={CheckCheck} label="Concluídas" value={summary.completed} onClick={() => pick("completed")} active={filter === "completed"} />
  </StatStrip>

  <div className="space-y-2">
    <PillTabs
      label="Situação"
      value={filter === "overdue" ? "all" : filter}
      onChange={(v) => setFilter(v)}
      items={FILTERS.map((f) => ({ value: f.value, label: f.label, count: counts[f.value as keyof typeof counts] }))}
    />
    {categories.length > 0 && (
      <PillTabs
        label="Categoria"
        value={catFilter}
        onChange={setCatFilter}
        items={[{ value: "all" as const, label: "Todas" }, ...categories.map((c) => ({ value: c.id, label: c.name, color: c.color }))]}
      />
    )}
  </div>
```

Imports novos: `ListTodo, Loader, AlarmClock, CheckCheck` (lucide), `PageHero, HeroAction, StatStrip, StatCard, PillTabs, GlassCard, GlassEmpty, ROW` de `@/components/immersive`, `BackgroundButton` de `@/components/appearance/background-button`, `taskSummary, taskStatusLine, isOverdue` de `@/lib/tasks/summary`. `PillTabs` com `value: number | "all"` exige o tipo genérico `T = number | "all"`: se o TypeScript reclamar do `"all"` literal, declare `const catItems: Pill<number | "all">[] = [...]` antes.

- [ ] **Step 4: Lista dentro de um `GlassCard`**

- Vazio: `<GlassCard body="none"><GlassEmpty lottie="/lottie/empty-tasks.lottie" text="Nenhuma tarefa aqui." action={<HeroAction icon={Plus} variant="solid" onClick={() => { setEditing(null); setModalOpen(true); }}>Nova tarefa</HeroAction>} /></GlassCard>` (sai o `Reveal` com o `div.glass` antigo).
- Com itens: `<GlassCard body="list">` envolvendo o `DndContext` e trocando `<div className="space-y-2">` por `<div className="space-y-1">`.
- Em `SortableTask`, a classe do wrapper vira `cn(ROW, "cursor-pointer items-start px-3 py-3")` (importar `cn` de `@/lib/utils`), e dentro dele trocar: `text-muted-foreground/50 hover:text-foreground` por `text-white/40 hover:text-white`; `border-muted-foreground/40 hover:border-primary` por `border-white/40 hover:border-white`; `text-muted-foreground line-through` por `text-white/50 line-through`; `text-foreground` por `text-white`; `text-xs text-muted-foreground` (descrição) por `text-xs text-white/60`; `text-red-600 dark:text-red-400` por `text-red-300`; `text-muted-foreground` restantes por `text-white/60`; `hover:bg-accent` por `hover:bg-white/10`.

- [ ] **Step 5: Erro de carregamento em `src/app/(app)/tarefas/page.tsx`**

```tsx
function TasksLoadError({ message }: { message: string }) {
  return (
    <GlassError title="Tarefas" heading="Não foi possível carregar as tarefas." message={message}>
      Se a tabela ainda não existe, rode{" "}
      <code className="rounded bg-white/10 px-1">supabase/migrations/20260701000002_tasks.sql</code> no SQL Editor do
      Supabase e recarregue.
    </GlassError>
  );
}
```
(import `GlassError` de `@/components/immersive`).

- [ ] **Step 6: Build e commit**

Run: `npm run build` → sem erro. Depois `rg "—|–" src/components/tasks src/lib/tasks "src/app/(app)/tarefas"` sem texto de UI.

```bash
git add src/lib/tasks/summary.ts src/components/tasks/tasks-view.tsx "src/app/(app)/tarefas/page.tsx"
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(tarefas): visual imersivo com resumo e filtro de atrasadas"
```

---

### Task 3: Calendário

**Files:**
- Create: `src/lib/calendar/summary.ts`
- Modify: `src/app/(app)/calendario/page.tsx`, `src/components/calendar/calendar-view.tsx`, `src/components/calendar/google-connect-button.tsx`, `src/components/calendar/google-import-button.tsx`

**Interfaces:** Produces `CalendarSummary`, `weekEndISO(today)`, `calendarSummary(...)`, `weekLine(n)`. `CalendarView` ganha a prop `summary: CalendarSummary`.

- [ ] **Step 1: Criar `src/lib/calendar/summary.ts`**

```ts
import type { EventOccurrence } from "@/lib/data/calendar";

export type CalendarSummary = {
  today: number;
  week: number;
  month: number;
  next: { title: string; date: string; time: string } | null;
};

/** Sábado da semana de `today` (semana de domingo a sábado, como a faixa do Dashboard). */
export function weekEndISO(today: string): string {
  const [y, m, d] = today.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + (6 - dt.getUTCDay()));
  return dt.toISOString().slice(0, 10);
}

/**
 * Resumo sempre "de agora": hoje, de hoje até sábado, o mês atual inteiro e o próximo evento.
 * `current` = ocorrências do mês atual; `following` = do mês seguinte (vazio se não foi preciso).
 */
export function calendarSummary(
  current: EventOccurrence[],
  following: EventOccurrence[],
  today: string,
  nowTime: string
): CalendarSummary {
  const weekEnd = weekEndISO(today);
  const all = [...current, ...following];
  const upcoming = all
    .filter((o) => o.date > today || (o.date === today && (o.event.all_day || o.time >= nowTime)))
    .sort((a, b) => (a.date === b.date ? a.time.localeCompare(b.time) : a.date.localeCompare(b.date)));
  const first = upcoming[0];
  return {
    today: current.filter((o) => o.date === today).length,
    week: all.filter((o) => o.date >= today && o.date <= weekEnd).length,
    month: current.length,
    next: first ? { title: first.event.title, date: first.date, time: first.time } : null,
  };
}

export function weekLine(n: number): string {
  if (n === 0) return "Nenhum evento esta semana";
  return n === 1 ? "1 evento esta semana" : `${n} eventos esta semana`;
}
```

- [ ] **Step 2: `src/app/(app)/calendario/page.tsx` calcula o resumo**

Dentro do `try` existente, depois de carregar `occurrences`:

```tsx
const today = todayISO();
const nowTime = spDateParts(new Date().toISOString()).time;
const current = offset === 0 ? occurrences : await getEventsForMonth(cy, cm);
const nm = shiftMonth(cy, cm, 1);
const crosses = weekEndISO(today).slice(0, 7) !== today.slice(0, 7);
const noneLeft = !current.some((o) => o.date >= today);
const following = crosses || noneLeft ? (offset === 1 ? occurrences : await getEventsForMonth(nm.year, nm.month)) : [];
summary = calendarSummary(current, following, today, nowTime);
```
Declarar `let summary: CalendarSummary;` junto de `let occurrences`. Imports: `todayISO, spDateParts` de `@/lib/dates`; `calendarSummary, weekEndISO, type CalendarSummary` de `@/lib/calendar/summary`. Passar `summary={summary}` ao `CalendarView`. `CalendarLoadError` vira `GlassError` (título "Calendário", heading "Não foi possível carregar os eventos.", mesmo texto da migração `20260701000001_calendar.sql` com `<code className="rounded bg-white/10 px-1">`).

- [ ] **Step 3: Topo, resumo e busca no `calendar-view.tsx`**

O cabeçalho antigo (ano, mês, setas e botões) é substituído por:

```tsx
<div className="mx-auto max-w-5xl space-y-5 text-white md:space-y-6">
  <Reveal>
    <PageHero
      title="Calendário"
      status={weekLine(summary.week)}
      actions={
        <>
          <GoogleConnectButton connected={google.connected} email={google.email} />
          {google.connected && <GoogleImportButton year={year} month={month} />}
          <BackgroundButton />
          <HeroAction icon={Plus} variant="solid" onClick={() => openNew()}>Novo evento</HeroAction>
        </>
      }
    />
  </Reveal>

  <StatStrip>
    <StatCard icon={CalendarCheck} label="Hoje" value={summary.today} />
    <StatCard icon={CalendarRange} label="Esta semana" value={summary.week} />
    <StatCard icon={CalendarDays} label="Este mês" value={summary.month} />
    <StatCard
      icon={Clock}
      label="Próximo evento"
      value={summary.next ? summary.next.title : "Nada marcado"}
      hint={summary.next ? `${formatDateBR(summary.next.date)} · ${summary.next.time}` : undefined}
    />
  </StatStrip>

  <SearchField value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pesquisar eventos..." />
```

- [ ] **Step 4: Grade do mês e agenda em dois `GlassCard`**

`<div className="grid grid-cols-1 gap-5 lg:grid-cols-5">` com:

a) `GlassCard className="lg:col-span-3" body="padded"` e `title={`${MONTH_NAMES[month - 1]} ${year}`}`, `headerRight` com as setas e o "Mês atual":
```tsx
<div className="flex items-center gap-1.5">
  {offset !== 0 && (
    <button onClick={() => goMonth(0)} className="mr-1 text-xs text-white/70 hover:text-white">Mês atual</button>
  )}
  <button onClick={() => goMonth(offset - 1)} aria-label="Mês anterior" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"><ChevronLeft className="h-4 w-4" /></button>
  <button onClick={() => goMonth(offset + 1)} aria-label="Próximo mês" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"><ChevronRight className="h-4 w-4" /></button>
</div>
```
A grade continua com a mesma lógica; trocar só as classes: `border-border` → `border-white/10`; dias da semana `text-muted-foreground` → `text-white/60` (fim de semana `text-white/35`); célula `hover:bg-accent/40` → `hover:bg-white/10`, `bg-muted/20` → `bg-white/[0.03]`; número de hoje `bg-primary text-primary-foreground shadow-[...]` → `bg-white text-[#0B1220]`; demais `text-foreground` → `text-white`, fim de semana → `text-white/50`; `+N` `text-primary` → `text-white/80`, `text-muted-foreground` → `text-white/60`. O `div.glass card-glow ...` externo da grade sai (o GlassCard já é o vidro).

b) `GlassCard className="lg:col-span-2" title="Agenda do mês" body="list"` com:
```tsx
<div className="px-2 pb-2">
  <PillTabs
    label="Categoria"
    value={catFilter}
    onChange={setCatFilter}
    items={[{ value: null, label: "Todas" }, ...EVENT_CATEGORIES.map((c) => ({ value: c.label, label: c.label, color: c.color }))]}
  />
</div>
{agendaDates.length === 0 ? (
  <p className="py-8 text-center text-sm text-white/60">{/* mesmas três mensagens de hoje */}</p>
) : (
  <div className="max-h-[520px] space-y-1 overflow-y-auto">
    {agendaDates.flatMap((d) => byDate.get(d)!).map((o) => (
      <ListRow
        key={o.key}
        onClick={() => setViewing(o)}
        leading={<DateTile date={o.date} />}
        title={o.event.title}
        meta={<>{o.time}{o.event.repeat !== "none" && <span className="ml-1 uppercase opacity-70">· {repeatLabel(o.event.repeat)}</span>}</>}
        trailing={<span className="h-2 w-2 rounded-full" style={{ backgroundColor: o.event.color }} />}
      />
    ))}
  </div>
)}
```
O clique em categoria ativa hoje desmarca (toggle); com `PillTabs` a pílula "Todas" faz isso. Os dois popups (eventos do dia e detalhe) **não mudam**. O `return` antigo `<div className="space-y-6">` é substituído pelo container do Step 3.

Imports novos: `CalendarCheck, CalendarRange` (lucide; `CalendarDays`, `Clock` já existem), `PageHero, HeroAction, StatStrip, StatCard, GlassCard, PillTabs, ListRow, DateTile, SearchField` de `@/components/immersive`, `BackgroundButton`, `Reveal`, `weekLine, type CalendarSummary` de `@/lib/calendar/summary`. `Search` deixa de ser usado: remova.

- [ ] **Step 5: Botões do Google no padrão de pílula**

Em `google-connect-button.tsx`: o estado conectado (`div` com `border-emerald-300 bg-emerald-50`) vira `className={cn(HERO_GLASS, "gap-2 pr-3")}` com o ícone `text-emerald-300`, o e-mail `text-white/90` e o botão de sair `text-white/60 hover:text-red-300`; o botão "Conectar Google Agenda" vira `className={HERO_GLASS}`. Em `google-import-button.tsx`, o `button` usa `className={HERO_GLASS}` mantendo o conteúdo. Import `HERO_GLASS` de `@/components/immersive` e `cn` se preciso.

- [ ] **Step 6: Build e commit**

Run: `npm run build` → sem erro; varredura de travessões em `src/components/calendar` e `src/lib/calendar`.

```bash
git add src/lib/calendar/summary.ts "src/app/(app)/calendario/page.tsx" src/components/calendar
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(calendario): visual imersivo com resumo da semana e proximo evento"
```

---

### Task 4: Senhas

**Files:** Modify `src/components/passwords/passwords-view.tsx`, `src/components/passwords/vault-lock.tsx`, `src/app/(app)/senhas/page.tsx`

- [ ] **Step 1: Resumo**

No `PasswordsView`:
```tsx
const withUrl = passwords.filter((p) => p.url).length;
const noSecret = passwords.filter((p) => !p.has_secret).length;
const n = passwords.length;
const statusLine = n === 0 ? "Nenhuma senha salva" : n === 1 ? "1 senha salva" : `${n} senhas salvas`;
```

- [ ] **Step 2: Topo, resumo e busca**

Substituir o cabeçalho antigo por (container `mx-auto max-w-5xl space-y-5 text-white md:space-y-6`):
```tsx
<Reveal>
  <PageHero
    title="Senhas"
    status={statusLine}
    actions={
      !locked && (
        <>
          {bioAvailable && (
            <HeroAction
              icon={isProtected ? ShieldCheck : Fingerprint}
              onClick={toggleProtection}
              title={isProtected ? "Proteção com Face ID ativa" : "Proteger o cofre com Face ID"}
            >
              {isProtected ? "Protegido" : "Proteger"}
            </HeroAction>
          )}
          <BackgroundButton />
          <HeroAction icon={Plus} variant="solid" onClick={() => { setEditing(null); setModalOpen(true); }}>Nova senha</HeroAction>
        </>
      )
    }
  />
</Reveal>
```
Dentro do ramo desbloqueado (antes da lista):
```tsx
<StatStrip cols={3}>
  <StatCard icon={KeyRound} label="Senhas salvas" value={n} />
  <StatCard icon={Globe} label="Com site" value={withUrl} />
  <StatCard icon={KeyRound} label="Sem senha guardada" value={noSecret} tone={noSecret > 0 ? "text-amber-300" : "text-white"} />
</StatStrip>
<SearchField value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pesquisar por título, usuário ou site..." />
```
(`Globe` de lucide; o `Search` antigo sai.) O ramo `locked` renderiza `<GlassCard body="none"><VaultLock ... /></GlassCard>`.

- [ ] **Step 3: Lista**

`<Reveal stagger className="space-y-2">` vira `<GlassCard body="list">`. Vazio: `<GlassEmpty lottie="/lottie/empty-passwords.lottie" text={search ? "Nenhuma senha encontrada." : "Nenhuma senha salva ainda."} />`. Cada senha: o `div.glass card-glow ...` vira `<div key={p.id} className={cn(ROW, "items-start px-3 py-3")}>`, com um primeiro filho
`<span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12"><KeyRound className="h-4 w-4 text-white" /></span>`, seguido do conteúdo atual (título, usuário, senha, site, notas) e das ações. Trocas de classe dentro: `text-muted-foreground` → `text-white/60`, `hover:text-foreground` → `hover:text-white`, `text-foreground` → `text-white`, `text-primary` (link do site) → `text-sky-300`, `hover:bg-accent` → `hover:bg-white/10`.

- [ ] **Step 4: `vault-lock.tsx`**

Raiz: `className="flex flex-col items-center justify-center gap-4 py-16 text-center text-white"`. Ícone: `bg-muted` → `bg-white/12`, `text-primary` → `text-white`. Botão desbloquear: `className={HERO_SOLID}`. `text-muted-foreground` → `text-white/65`, `hover:text-foreground` → `hover:text-white`. A lógica não muda.

- [ ] **Step 5: Erro de carregamento**

`PasswordsLoadError` vira `GlassError` (título "Senhas", heading "Não foi possível carregar o cofre.", texto da migração `20260701000003_passwords.sql`).

- [ ] **Step 6: Build e commit**

Run: `npm run build`; varredura de travessões em `src/components/passwords`.
```bash
git add src/components/passwords "src/app/(app)/senhas/page.tsx"
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(senhas): visual imersivo com resumo"
```

---

### Task 5: Sugestões e admin

**Files:** Modify `src/app/(app)/sugestoes/page.tsx`, `src/app/(app)/admin/sugestoes/page.tsx`, `src/components/suggestions/suggestions-view.tsx`, `src/components/suggestions/admin-suggestions-view.tsx`

- [ ] **Step 1: Página `/sugestoes`**

```tsx
export default async function SugestoesPage() {
  const suggestions = await getSuggestions();
  const open = suggestions.filter((s) => s.status === "aberto").length;
  const done = suggestions.length - open;
  return (
    <div className="mx-auto max-w-5xl space-y-5 text-white md:space-y-6">
      <Reveal>
        <PageHero
          title="Sugestões"
          status={open === 0 ? "Nenhuma em aberto" : open === 1 ? "1 em aberto" : `${open} em aberto`}
          actions={
            <>
              <BackgroundButton />
              <HeroAction icon={Plus} variant="solid" href="#sugg-form">Nova sugestão</HeroAction>
            </>
          }
        />
      </Reveal>
      <StatStrip cols={3}>
        <StatCard icon={CircleDot} label="Em aberto" value={open} />
        <StatCard icon={CheckCheck} label="Feitas" value={done} />
        <StatCard icon={Lightbulb} label="Total" value={suggestions.length} />
      </StatStrip>
      <SuggestionsView suggestions={suggestions} />
    </div>
  );
}
```

- [ ] **Step 2: `suggestions-view.tsx`**

- Raiz `div.max-w-3xl space-y-6` vira `div.space-y-5`.
- O `form#sugg-form` deixa de ter a classe `glass ...`; fica `className="space-y-4"` dentro de `<GlassCard title="Nova sugestão">` (o `id="sugg-form"` vai para o `GlassCard`? Não: mantenha o `id` no `form` e acrescente `scroll-mt-24` à classe dele).
- `Input` do título: `className={GLASS_FIELD}`; `textarea`: `className={GLASS_FIELD}`; labels `text-white/85`.
- "Anexar prints": `className={cn(HERO_GLASS, "w-fit cursor-pointer")}`. Botão enviar: `className={HERO_SOLID}`.
- Lista: `<GlassCard title="Registradas" body="list">`; vazio `<GlassEmpty lottie="/lottie/empty-suggestions.lottie" text="Nenhuma sugestão ainda." />`.
- Cada sugestão: wrapper `cn(ROW, "items-start px-3 py-3")`; à esquerda, se houver imagem, `<Image src={imgs[0]} alt="" width={48} height={48} unoptimized className="h-12 w-12 shrink-0 rounded-xl object-cover" />`, senão `<span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/12"><Lightbulb className="h-4 w-4" /></span>`. Etiqueta de situação: aberto `bg-amber-400/15 text-amber-300`, feito `bg-emerald-400/15 text-emerald-300`. As imagens completas continuam abaixo do texto como hoje, mas em miniaturas `h-16 w-16 rounded-lg object-cover` com link para a original. `text-muted-foreground` → `text-white/60`, `hover:bg-accent` → `hover:bg-white/10`.

- [ ] **Step 3: Admin**

Página: mesmo esqueleto do Step 1 com `eyebrow="Admin"`, `title="Sugestões"`, sem `HeroAction` (só `BackgroundButton`), resumo com os números de `getAllSuggestions()`. `admin-suggestions-view.tsx`: mesmas trocas de lista do Step 2 (wrapper de linha, etiquetas, cores), mantendo autor e ações de admin.

- [ ] **Step 4: Build e commit**

```bash
git add "src/app/(app)/sugestoes/page.tsx" "src/app/(app)/admin/sugestoes/page.tsx" src/components/suggestions
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(sugestoes): visual imersivo com resumo"
```

---

### Task 6: Perfil

**Files:** Modify `src/app/(app)/perfil/page.tsx`, `src/components/profile/profile-form.tsx`, `src/components/auth/new-password-form.tsx`

- [ ] **Step 1: Página**

```tsx
export default async function PerfilPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const profile = await getProfile();
  const name = profile?.display_name || user?.email?.split("@")[0] || "";
  return (
    <div className="mx-auto max-w-3xl space-y-5 text-white md:space-y-6">
      <Reveal>
        <PageHero title="Perfil" status={user?.email ? `${name} · ${user.email}` : name} />
      </Reveal>
      <Reveal><GlassCard title="Dados"><ProfileForm profile={profile} /></GlassCard></Reveal>
      <Reveal>
        <GlassCard title="Aparência">
          <p className="mb-4 text-sm text-white/65">Escolha a foto ou a cor de fundo do app. Vale para todos os seus aparelhos.</p>
          <AppearancePicker />
        </GlassCard>
      </Reveal>
      <Reveal>
        <GlassCard title="Trocar senha">
          <p className="mb-4 text-sm text-white/65">Defina uma nova senha de acesso.</p>
          <NewPasswordForm mode="change" />
        </GlassCard>
      </Reveal>
      {process.env.NEXT_PUBLIC_GOOGLE_LOGIN_ON === "1" && (
        <Reveal>
          <GlassCard title="Conta Google">
            <p className="mb-4 text-sm text-white/65">Vincule para entrar com o Google nesta mesma conta, com os seus dados.</p>
            <GoogleIdentity />
          </GlassCard>
        </Reveal>
      )}
      <Reveal>
        <GlassCard title="Notificações">
          <p className="mb-4 text-sm text-white/65">Receba lembretes de eventos e tarefas neste dispositivo, mesmo com o app fechado.</p>
          <NotificationsSetup />
        </GlassCard>
      </Reveal>
    </div>
  );
}
```
Imports: `createClient` de `@/lib/supabase/server`, `PageHero, GlassCard` de `@/components/immersive`.

- [ ] **Step 2: `profile-form.tsx` e `new-password-form.tsx`**

`profile-form.tsx`: a classe do `form` vira `"max-w-md space-y-5"` (o vidro agora é do GlassCard); `Input` recebe `className={GLASS_FIELD}`; labels `text-white/85`; botão salvar `className={HERO_SOLID}`. `new-password-form.tsx`: `Input` com `className={GLASS_FIELD}`, botão principal `HERO_SOLID`, `text-muted-foreground` → `text-white/65`. Esse formulário também aparece em `/redefinir-senha`, que fica com o mesmo visual (Task 7).

- [ ] **Step 3: Build e commit**

```bash
git add "src/app/(app)/perfil/page.tsx" src/components/profile/profile-form.tsx src/components/auth/new-password-form.tsx
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(perfil): secoes em cards de vidro e topo imersivo"
```

---

### Task 7: Telas de entrada

**Files:** Modify `src/app/(auth)/layout.tsx`, `src/app/(auth)/login/page.tsx`, `cadastro/page.tsx`, `recuperar-senha/page.tsx`, `redefinir-senha/page.tsx`, `src/components/auth/cadastro-form.tsx`, `src/components/auth/google-button.tsx` (se tiver classes claras), `src/components/layout/sidebar.tsx` (só o logo)

- [ ] **Step 1: Fundo Lago 60/3 no layout de entrada**

```tsx
import { AppearanceProvider } from "@/components/appearance/appearance-provider";
import { BackgroundLayer } from "@/components/appearance/background-layer";
import { DEFAULT_APPEARANCE } from "@/lib/appearance/schema";

/** Telas de entrada: a mesma foto que um usuário novo vê no app (Lago, escurecer 60%, desfoque 3px). */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppearanceProvider initial={DEFAULT_APPEARANCE}>
      <BackgroundLayer />
      {children}
    </AppearanceProvider>
  );
}
```
(sai o `grain-overlay`, que foi feito para fundo liso.)

- [ ] **Step 2: Card e campos das 4 telas**

Em cada página: o card `glass rounded-3xl border border-border p-8 shadow-2xl` vira `imm-glass rounded-3xl p-8 text-white shadow-2xl`; o logo perde `invert dark:invert-0`; `text-muted-foreground` → `text-white/70`; `text-foreground` → `text-white`; `Input` com `className={GLASS_FIELD}`; botão principal (Entrar, Criar conta no cadastro, Enviar, Salvar) `className={cn(HERO_SOLID, "flex-1 justify-center")}`; secundário ("Criar conta" no login) `className={cn(HERO_GLASS, "flex-1 justify-center")}`; separador `bg-border` → `bg-white/15`; caixas de erro `border-red-400/30 bg-red-500/10 text-red-300` e de mensagem `border-emerald-400/30 bg-emerald-500/10 text-emerald-300` (sem as variantes claras). `text-gradient` no título continua. Mesmas trocas dentro de `cadastro-form.tsx`.

- [ ] **Step 3: Logo do menu**

`src/components/layout/sidebar.tsx:87`: remover `invert dark:invert-0` (o app é sempre escuro; o resultado na tela não muda).

- [ ] **Step 4: Build e commit**

```bash
git add "src/app/(auth)" src/components/auth src/components/layout/sidebar.tsx
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(entrada): telas de login com foto Lago e card de vidro"
```

---

### Task 8: Documentação

**Files:** Modify `HANDOFF.md`, `docs/design/README.md`

- [ ] **Step 1:** HANDOFF: data do topo, bullet "Onda 23" na seção 2 (estado atual) e seção `### 3.26 Onda 23: áreas no padrão imersivo` com: peças de `src/components/immersive/`, o que mudou em cada área, a exceção de consulta do Calendário, o que ficou de fora (Finanças, modais), sem migração. Seção 4: o roteiro passa a ter só Finanças pendente.
- [ ] **Step 2:** `docs/design/README.md`: nota curta "Peças imersivas (Onda 23)" com a lista das peças e a regra "nova área usa `src/components/immersive`".
- [ ] **Step 3: Commit**

```bash
git add HANDOFF.md docs/design/README.md
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "docs: Onda 23 no HANDOFF e no guia de design"
```
