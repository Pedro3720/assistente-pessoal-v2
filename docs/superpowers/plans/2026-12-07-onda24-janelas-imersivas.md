# Onda 24: janelas no padrão imersivo, plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Levar as janelas de criar, editar, detalhes, categorias e confirmação das áreas (fora Finanças) para o vidro da Onda 23: cartão centralizado no PC, folha de baixo no celular, Salvar num rodapé fixo e confirmação de excluir em janela de vidro.

**Architecture:** Duas peças novas em `src/components/immersive/`: `GlassSheet` (com `SheetFooter`), que escolhe entre cartão `motion` (PC) e `Drawer` do `vaul` (celular) por um hook `useIsMobile`, e `ConfirmProvider`/`useConfirm`, uma confirmação por Promise montada no layout do app. Cada janela troca só a moldura, os campos e o rodapé; a lógica fica igual. `ui/modal.tsx` não muda e passa a ser usado só por Finanças.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Tailwind v4, `motion` (`motion/react`), `vaul` 1.1, lucide-react.

Spec: `docs/superpowers/specs/2026-12-07-onda24-janelas-imersivas-design.md`.

## Global Constraints

- Texto visível ao usuário em português, **sem travessão (U+2014) nem meia-risca (U+2013)**. Antes de cada commit: `rg "\x{2014}|\x{2013}" src` não pode mostrar texto de UI novo.
- **Não tocar**: `src/app/(app)/financas/**`, `src/components/finance/**`, `src/components/ui/modal.tsx`, `src/components/ui/select-menu.tsx`, `src/components/ui/icon-picker.tsx`.
- **Nenhuma função muda**: os mesmos campos, validações, ações, textos de botão e de confirmação; Esc e clique fora continuam fechando.
- Sem migração e sem consulta nova.
- Vidro das janelas: classe `.imm-glass-strong` (`rgb(12 16 26 / 0.78)`, `blur(28px) saturate(150%)`, borda `white/14`). Fundo da página atrás: `bg-black/50 backdrop-blur-sm` (ou `bg-black/20` no `backdrop="light"`).
- Texto sobre vidro: `text-white`, secundário `text-white/60` a `text-white/70`, rótulos `text-white/85`; nunca `text-muted-foreground`, `text-foreground`, `bg-accent`, `bg-muted`, `bg-popover`, `bg-primary`, `border-border` nos arquivos tocados.
- Campos: `GLASS_FIELD` (de `@/components/immersive`). Botões: ação principal `HERO_SOLID`, secundária `HERO_GLASS`, perigo `text-red-300` (texto) ou `bg-red-500/90` (botão cheio da confirmação).
- Celular = largura abaixo de 768px (`max-width: 767px`).
- Validação: `npm run build` (não há testes; `npm run lint` tem bug antigo, ignorar). Conferência visual no navegador é feita pelo controlador.
- Commit: `git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "..."`, mensagem terminando com linha em branco e `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Sem push.

## Estrutura de arquivos

- Create `src/hooks/use-is-mobile.ts`: `useIsMobile(): boolean | null` (null antes de montar).
- Create `src/components/immersive/glass-sheet.tsx`: `GlassSheet`, `SheetFooter`.
- Create `src/components/immersive/confirm-dialog.tsx`: `ConfirmProvider`, `useConfirm`.
- Modify `src/components/immersive/index.ts`, `src/components/immersive/search-field.tsx` (`GLASS_FIELD`), `src/app/globals.css`, `src/app/(app)/layout.tsx`.
- Modify por área: `appearance/appearance-sheet.tsx`; `tasks/{task-modal,task-detail-modal,task-category-manager,tasks-view}.tsx`; `calendar/{event-modal,calendar-view}.tsx`; `passwords/{password-modal,passwords-view}.tsx`; `suggestions/{suggestions-view,admin-suggestions-view}.tsx`; `layout/{quick-actions,more-sheet}.tsx`.

---

### Task 1: Peças `GlassSheet` e `ConfirmDialog`, e o painel Fundo usando-as

**Files:**
- Create: `src/hooks/use-is-mobile.ts`, `src/components/immersive/glass-sheet.tsx`, `src/components/immersive/confirm-dialog.tsx`
- Modify: `src/app/globals.css`, `src/components/immersive/search-field.tsx`, `src/components/immersive/index.ts`, `src/app/(app)/layout.tsx`, `src/components/appearance/appearance-sheet.tsx`

**Interfaces:**
- Produces:
  - `useIsMobile(): boolean | null`
  - `GlassSheet({ title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; size?: "md" | "lg"; backdrop?: "default" | "light" })`
  - `SheetFooter({ primary: { label: string; onClick?: () => void; type?: "button" | "submit"; form?: string; disabled?: boolean }; secondary?: { label: string; onClick: () => void }; danger?: { label: string; onClick: () => void } })`
  - `ConfirmProvider({ children })`, `useConfirm(): (o: ConfirmOptions) => Promise<boolean>`, `type ConfirmOptions = { title: string; message?: string; confirmLabel?: string; tone?: "danger" | "default" }`

- [ ] **Step 1: Classe de vidro forte em `globals.css`**, logo depois do bloco `.imm-glass` (mesma camada):

```css
  /* Onda 24: vidro das janelas (mais opaco para leitura de formulário). */
  .imm-glass-strong {
    background: rgb(12 16 26 / 0.78);
    backdrop-filter: blur(28px) saturate(150%);
    -webkit-backdrop-filter: blur(28px) saturate(150%);
    border: 1px solid rgb(255 255 255 / 0.14);
  }
```

- [ ] **Step 2: `GLASS_FIELD` com seletores nativos escuros.** Em `src/components/immersive/search-field.tsx`, acrescente `[color-scheme:dark]` ao fim da string `GLASS_FIELD` (não mude o resto).

- [ ] **Step 3: `src/hooks/use-is-mobile.ts`**

```ts
"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 767px)";

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

/** true abaixo de 768px; null no servidor e antes de hidratar (não renderize nada nesse caso). */
export function useIsMobile(): boolean | null {
  return useSyncExternalStore<boolean | null>(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => null
  );
}
```

- [ ] **Step 4: `src/components/immersive/glass-sheet.tsx`**

```tsx
"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Drawer } from "vaul";
import { fade, fadeScale } from "@/lib/motion";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { cn } from "@/lib/utils";
import { HERO_GLASS, HERO_SOLID } from "./hero-action";

type Props = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg";
  /** "light": sem desfoque e mais leve, para ver a prévia ao vivo atrás (painel Fundo). */
  backdrop?: "default" | "light";
};

const OVERLAY = { default: "bg-black/50 backdrop-blur-sm", light: "bg-black/20" };
const CLOSE =
  "grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white";

/**
 * Janela de vidro das áreas (Onda 24). PC: cartão centralizado. Celular: folha de baixo (vaul).
 * O pai renderiza condicionalmente e passa onClose, como no Modal antigo. Fechamentos do usuário
 * (X, Esc, clique fora, arrastar) tocam a saída antes de avisar o pai.
 */
export function GlassSheet(props: Props) {
  const isMobile = useIsMobile();
  if (isMobile === null) return null;
  return isMobile ? <MobileSheet {...props} /> : <DesktopSheet {...props} />;
}

function Header({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 px-6 pb-4 pt-5">
      <h2 id={id} className="font-display text-lg font-bold tracking-tight text-white">
        {title}
      </h2>
      <button type="button" onClick={onClose} aria-label="Fechar" className={CLOSE}>
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function DesktopSheet({ title, onClose, children, footer, size = "md", backdrop = "default" }: Props) {
  const [open, setOpen] = useState(true);
  const reduce = useReducedMotion();
  const id = useId();
  const close = () => (reduce ? onClose() : setOpen(false));
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  return createPortal(
    <AnimatePresence initial={!reduce} onExitComplete={onClose}>
      {open && (
        <motion.div
          variants={fade}
          initial="hidden"
          animate="visible"
          exit="exit"
          className={cn("fixed inset-0 z-[100] flex items-center justify-center p-4", OVERLAY[backdrop])}
          data-portal-root
          onClick={close}
        >
          <motion.div
            variants={fadeScale}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog"
            aria-modal="true"
            aria-labelledby={id}
            className={cn(
              "imm-glass-strong flex max-h-[90vh] w-full flex-col overflow-hidden rounded-3xl text-white shadow-2xl",
              size === "lg" ? "max-w-lg" : "max-w-md"
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <Header id={id} title={title} onClose={close} />
            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
            {footer && <div className="border-t border-white/10 px-6 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

function MobileSheet({ title, onClose, children, footer, backdrop = "default" }: Props) {
  const [open, setOpen] = useState(true);
  return (
    <Drawer.Root
      open={open}
      onOpenChange={setOpen}
      onAnimationEnd={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <Drawer.Portal>
        <Drawer.Overlay className={cn("fixed inset-0 z-[100]", OVERLAY[backdrop])} />
        <Drawer.Content
          aria-describedby={undefined}
          className="imm-glass-strong fixed inset-x-0 bottom-0 z-[100] flex max-h-[92dvh] flex-col rounded-t-3xl text-white shadow-2xl outline-none"
        >
          <div className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-white/30" />
          <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-3">
            <Drawer.Title className="font-display text-lg font-bold tracking-tight text-white">{title}</Drawer.Title>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fechar" className={CLOSE}>
              <X className="h-4 w-4" />
            </button>
          </div>
          <div
            className={cn(
              "min-h-0 flex-1 overflow-y-auto px-5",
              footer ? "pb-5" : "pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"
            )}
          >
            {children}
          </div>
          {footer && (
            <div className="border-t border-white/10 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">{footer}</div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/** Rodapé padrão das janelas: perigo à esquerda (opcional), secundária em vidro e a principal branca. */
export function SheetFooter({
  primary,
  secondary,
  danger,
}: {
  primary: { label: string; onClick?: () => void; type?: "button" | "submit"; form?: string; disabled?: boolean };
  secondary?: { label: string; onClick: () => void };
  danger?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex items-center gap-2">
      {danger && (
        <button
          type="button"
          onClick={danger.onClick}
          className="h-10 rounded-full px-3 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/10"
        >
          {danger.label}
        </button>
      )}
      <div className="ml-auto flex flex-1 items-center justify-end gap-2 sm:flex-none">
        {secondary && (
          <button type="button" onClick={secondary.onClick} className={cn(HERO_GLASS, "flex-1 justify-center sm:flex-none")}>
            {secondary.label}
          </button>
        )}
        <button
          type={primary.type ?? "button"}
          form={primary.form}
          onClick={primary.onClick}
          disabled={primary.disabled}
          className={cn(HERO_SOLID, "flex-1 justify-center sm:flex-none")}
        >
          {primary.label}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: `src/components/immersive/confirm-dialog.tsx`**

```tsx
"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { HERO_GLASS, HERO_SOLID } from "./hero-action";

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  tone?: "danger" | "default";
};

type Request = ConfirmOptions & { resolve: (ok: boolean) => void };

// Sem provider (não deveria acontecer nas áreas), cai na caixa do navegador.
const Ctx = createContext<(o: ConfirmOptions) => Promise<boolean>>(async (o) => window.confirm(o.title));

/** Confirmação de vidro por Promise: `if (!(await confirm({ title: "Excluir esta tarefa?" }))) return;` */
export function useConfirm() {
  return useContext(Ctx);
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<Request | null>(null);
  const confirm = useCallback(
    (o: ConfirmOptions) => new Promise<boolean>((resolve) => setReq({ ...o, resolve })),
    []
  );
  const done = (ok: boolean) => {
    req?.resolve(ok);
    setReq(null);
  };
  return (
    <Ctx.Provider value={confirm}>
      {children}
      {req && <ConfirmDialog req={req} onDone={done} />}
    </Ctx.Provider>
  );
}

function ConfirmDialog({ req, onDone }: { req: Request; onDone: (ok: boolean) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onDone]);

  const danger = (req.tone ?? "danger") === "danger";
  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={() => onDone(false)}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="imm-glass-strong w-full max-w-sm rounded-3xl p-6 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-title" className="font-display text-lg font-bold tracking-tight">
          {req.title}
        </h2>
        {req.message && <p className="mt-2 text-sm text-white/70">{req.message}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" autoFocus onClick={() => onDone(false)} className={HERO_GLASS}>
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onDone(true)}
            className={
              danger
                ? "inline-flex h-10 items-center rounded-full bg-red-500/90 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-500"
                : cn(HERO_SOLID)
            }
          >
            {req.confirmLabel ?? "Excluir"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
```

- [ ] **Step 6: Exportar no barrel** `src/components/immersive/index.ts` (acrescentar ao fim):

```ts
export { GlassSheet, SheetFooter } from "./glass-sheet";
export { ConfirmProvider, useConfirm, type ConfirmOptions } from "./confirm-dialog";
```

- [ ] **Step 7: Provider no layout do app.** Em `src/app/(app)/layout.tsx`, importe `ConfirmProvider` de `@/components/immersive` e envolva o conteúdo logo dentro do `AppearanceProvider`:

```tsx
    <AppearanceProvider initial={profile?.appearance ?? DEFAULT_APPEARANCE}>
      <ConfirmProvider>
        <BackgroundLayer />
        <div className="flex min-h-screen md:h-screen md:overflow-hidden">
          {/* ... tudo igual ... */}
        </div>
      </ConfirmProvider>
    </AppearanceProvider>
```

- [ ] **Step 8: Painel Fundo usando a peça.** `src/components/appearance/appearance-sheet.tsx` inteiro:

```tsx
"use client";

import { GlassSheet } from "@/components/immersive";
import { AppearancePicker } from "./appearance-picker";

export function AppearanceSheet({ onClose }: { onClose: () => void }) {
  return (
    <GlassSheet title="Fundo" onClose={onClose} backdrop="light">
      <AppearancePicker />
    </GlassSheet>
  );
}
```

- [ ] **Step 9: Verificar e commitar.** `npm run build` sem erro; `rg "\x{2014}|\x{2013}" src/components/immersive src/hooks src/components/appearance` sem texto de UI.

```bash
git add src/hooks/use-is-mobile.ts src/components/immersive src/app/globals.css "src/app/(app)/layout.tsx" src/components/appearance/appearance-sheet.tsx
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(ui): janela de vidro e confirmacao da Onda 24, painel Fundo usando-as"
```

---

### Task 2: Tarefas

**Files:** Modify `src/components/tasks/task-modal.tsx`, `src/components/tasks/task-detail-modal.tsx`, `src/components/tasks/task-category-manager.tsx`, `src/components/tasks/tasks-view.tsx`

**Interfaces:** Consumes `GlassSheet`, `SheetFooter`, `useConfirm`, `GLASS_FIELD`, `HERO_GLASS` de `@/components/immersive`.

- [ ] **Step 1: `task-modal.tsx`.** Troque o `<div className="fixed inset-0 ...">` externo e o cartão interno (com cabeçalho próprio e botão X) por:

```tsx
<GlassSheet
  title={/* o mesmo título de hoje (ex.: editing ? "Editar tarefa" : "Nova tarefa") */}
  onClose={onClose}
  footer={
    <SheetFooter
      secondary={{ label: "Cancelar", onClick: onClose }}
      primary={{ label: /* o mesmo texto do botão de salvar de hoje, inclusive o estado "Salvando..." */, onClick: /* o mesmo handler */, disabled: /* a mesma condição */ }}
    />
  }
>
  <div className="space-y-4">{/* os mesmos campos, na mesma ordem */}</div>
</GlassSheet>
```
  Remova o botão de salvar do corpo (ele passa para o rodapé). Em todos os `input`, `textarea` e `select`: `className={GLASS_FIELD}` (mantendo `resize-none` nos `textarea` e `disabled:opacity-50` onde já existe). Rótulos: `text-sm font-medium text-white/85`. Textos de apoio `text-muted-foreground` viram `text-white/60`. Botões internos que hoje usam `border-border`/`bg-accent` (ex.: escolha de prioridade ou lembrete, se houver) viram pílulas: inativo `border border-white/15 bg-white/10 text-white/80 hover:bg-white/20`, ativo `bg-white text-[#0B1220]`, ambos `rounded-full px-3 py-1.5 text-xs font-medium`. Se o formulário usar `<form onSubmit>`, dê `id="task-form"` ao form e use `primary={{ type: "submit", form: "task-form", ... }}` sem `onClick`.

- [ ] **Step 2: `task-detail-modal.tsx`.** Troque `Modal` por `GlassSheet title="Detalhes da tarefa"`. As três ações que hoje ficam no rodapé próprio vão para `footer`:

```tsx
<SheetFooter
  danger={{ label: "Excluir", onClick: onRemove }}
  secondary={{ label: done ? "Reabrir" : "Concluir", onClick: onToggle }}
  primary={{ label: "Editar", onClick: onEdit }}
/>
```
  Mantenha os textos atuais se forem diferentes de "Excluir", "Reabrir", "Concluir" e "Editar" (leia o arquivo). Remova o rodapé antigo do corpo. Classes de tema claro no corpo (`text-muted-foreground`, `border-border`, `bg-muted`) viram `text-white/60`, `border-white/10`, `bg-white/10`. As etiquetas de situação e prioridade (`STATUS_META`, `PRIORITY_META`) não mudam.

- [ ] **Step 3: `task-category-manager.tsx`.** Troque `Modal` por `GlassSheet title="Categorias de tarefas"` (sem `footer`; o botão de adicionar continua no corpo). Campo de nome com `GLASS_FIELD`; botão de adicionar com `HERO_SOLID`; linhas com `rounded-2xl px-2 py-2 hover:bg-white/10`; classes de tema claro trocadas como no Step 2. O `confirm(...)` de excluir categoria vira:

```tsx
const confirm = useConfirm();
// ...
if (!(await confirm({ title: "Excluir esta categoria?", message: "As tarefas dela ficam sem categoria." }))) return;
```
  (o handler passa a ser `async` se ainda não for).

- [ ] **Step 4: `tasks-view.tsx`.** O `confirm("Excluir esta tarefa?")` vira `await confirm({ title: "Excluir esta tarefa?" })` com `const confirm = useConfirm();` no componente; o handler fica `async`. Nada mais muda nesse arquivo.

- [ ] **Step 5: Verificar e commitar.** `npm run build`; varredura de travessões; `rg "bg-popover|border-border|bg-muted|text-muted-foreground|bg-accent|bg-primary" src/components/tasks/task-modal.tsx src/components/tasks/task-detail-modal.tsx src/components/tasks/task-category-manager.tsx` sem resultado.

```bash
git add src/components/tasks
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(tarefas): janelas de vidro e confirmacao no app"
```

---

### Task 3: Calendário

**Files:** Modify `src/components/calendar/event-modal.tsx`, `src/components/calendar/calendar-view.tsx`

**Interfaces:** Consumes `GlassSheet`, `SheetFooter`, `useConfirm`, `GLASS_FIELD`, `HERO_GLASS`, `DateTile`/`ListRow` (se ajudar) de `@/components/immersive`.

- [ ] **Step 1: `event-modal.tsx`.** Troque o `fixed inset-0` externo e o cartão por `GlassSheet size="lg"` com o mesmo título de hoje. O botão Salvar, que hoje fica no cabeçalho, sai de lá e vai para:

```tsx
footer={
  <SheetFooter
    secondary={{ label: "Cancelar", onClick: onClose }}
    primary={{ label: /* mesmo texto e estado de salvando */, onClick: /* mesmo handler */, disabled: /* mesma condição */ }}
  />
}
```
  Campos (`input` de texto, `date`, `time`, `select`, `textarea`) com `GLASS_FIELD`; rótulos `text-white/85`; escolha de cor e de categoria, se forem botões, viram pílulas como na Task 2 Step 1 (inativo vidro, ativo branco); interruptor de dia inteiro e repetição mantêm a lógica, só trocam as classes de tema claro por `white/..`.

- [ ] **Step 2: `calendar-view.tsx`, popup de eventos do dia** (`dayPopup`). Troque o `<div className="fixed inset-0 ...">` com fundo e cartão por `<GlassSheet title={/* o mesmo título com a data */} onClose={() => setDayPopup(null)}>`. A lista de eventos do dia fica no corpo, cada um como linha `rounded-2xl px-2 py-2.5 hover:bg-white/10` (ou `ListRow` com `DateTile`/ponto de cor, como na Agenda). O botão de criar evento nesse dia, se existir, vai para `footer` com `SheetFooter primary`.

- [ ] **Step 3: `calendar-view.tsx`, popup de detalhe** (`viewing`). Troque por `<GlassSheet title={viewing.event.title} onClose={() => setViewing(null)} footer={<SheetFooter danger={{ label: "Excluir", onClick: /* mesmo handler de excluir */ }} primary={{ label: "Editar", onClick: /* mesmo handler de editar */ }} />}>` com os mesmos dados no corpo (data, hora, categoria, descrição, repetição) em `text-white/70`. Mantenha os textos atuais dos botões se forem outros.

- [ ] **Step 4: Confirmação.** O `confirm("Excluir este evento?")` vira `await confirm({ title: "Excluir este evento?" })` com `const confirm = useConfirm();`.

- [ ] **Step 5: Verificar e commitar.** `npm run build`; varredura de travessões; `rg "bg-popover|border-border|bg-muted|text-muted-foreground|bg-accent|bg-primary" src/components/calendar/event-modal.tsx src/components/calendar/calendar-view.tsx` sem resultado.

```bash
git add src/components/calendar
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(calendario): janelas de vidro, popups e confirmacao no app"
```

---

### Task 4: Senhas

**Files:** Modify `src/components/passwords/password-modal.tsx`, `src/components/passwords/passwords-view.tsx`

- [ ] **Step 1: `password-modal.tsx`.** `GlassSheet title={editing ? "Editar senha" : "Nova senha"}` (o título atual é "Editar Senha"/"Nova Senha" com maiúscula; passe para minúscula no segundo termo, como as outras janelas). Rodapé:

```tsx
<SheetFooter
  secondary={{ label: "Cancelar", onClick: onClose }}
  primary={{ label: saving ? "Salvando..." : editing ? "Salvar alterações" : "Salvar senha", onClick: save, disabled: saving || !title.trim() }}
/>
```
  Remova o botão de salvar do corpo. Campos com `GLASS_FIELD` (o de senha mantém `pr-10 font-mono`); o olho continua dentro do campo; o botão "Gerar" vira `cn(HERO_GLASS, "h-auto px-3 text-xs")`. Rótulos `text-white/85`.

- [ ] **Step 2: `passwords-view.tsx`, confirmações.** Com `const confirm = useConfirm();`:
  - `confirm("Excluir esta senha?")` vira `await confirm({ title: "Excluir esta senha?" })`.
  - `confirm("Desativar a proteção com Face ID do cofre?")` vira `await confirm({ title: "Desativar a proteção com Face ID do cofre?", confirmLabel: "Desativar" })`.
  Os handlers ficam `async`. Nada do fluxo de cofre, revelar ou copiar muda.

- [ ] **Step 3: Verificar e commitar.** `npm run build`; varredura de travessões; `rg "bg-popover|border-border|bg-muted|text-muted-foreground|bg-accent|bg-primary" src/components/passwords/password-modal.tsx` sem resultado.

```bash
git add src/components/passwords
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(senhas): janela de vidro e confirmacao no app"
```

---

### Task 5: Sugestões e gavetas do celular

**Files:** Modify `src/components/suggestions/suggestions-view.tsx`, `src/components/suggestions/admin-suggestions-view.tsx`, `src/components/layout/quick-actions.tsx`, `src/components/layout/more-sheet.tsx`

- [ ] **Step 1: Confirmações de Sugestões.** Com `const confirm = useConfirm();`:
  - `suggestions-view.tsx`: `confirm("Excluir esta sugestão?")` vira `await confirm({ title: "Excluir esta sugestão?" })`.
  - `admin-suggestions-view.tsx`: `confirm("Excluir esta sugestão do usuário?")` vira `await confirm({ title: "Excluir esta sugestão do usuário?" })`.

- [ ] **Step 2: Gavetas Criar e Mais.** Em `quick-actions.tsx` e `more-sheet.tsx`, só classes (a estrutura `Drawer` e a lógica ficam):
  - `Drawer.Content`: troque `border-t border-border bg-popover` por `imm-glass-strong text-white` (mantendo `fixed inset-x-0 bottom-0 z-[100] rounded-t-3xl p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] shadow-2xl outline-none`).
  - Alça: `bg-border` vira `bg-white/30`.
  - Título: `font-display text-lg font-bold tracking-tight`.
  - Botão fechar: `grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-white/10 text-white/80 hover:bg-white/20 hover:text-white`.
  - Itens da lista: `hover:bg-accent` vira `hover:bg-white/10`; `text-muted-foreground` vira `text-white/60`; ícones em quadrado, se houver `bg-muted`/`bg-accent`, viram `bg-white/12`.

- [ ] **Step 3: Verificar e commitar.** `npm run build`; varredura de travessões; `rg "confirm\(\"" src --glob '!src/components/finance/**'` só pode achar o `window.confirm` do fallback em `confirm-dialog.tsx`; `rg "bg-popover|border-border|bg-accent|text-muted-foreground" src/components/layout/quick-actions.tsx src/components/layout/more-sheet.tsx` sem resultado.

```bash
git add src/components/suggestions src/components/layout/quick-actions.tsx src/components/layout/more-sheet.tsx
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(ui): confirmacao de vidro em Sugestoes e gavetas do celular no vidro"
```

---

### Task 6: Documentação

**Files:** Modify `HANDOFF.md`, `docs/design/README.md`

- [ ] **Step 1:** HANDOFF: data do topo, bullet "Onda 24" na seção 2 e seção `### 3.28 Onda 24: janelas no padrão imersivo` com: peças novas (`GlassSheet`, `SheetFooter`, `ConfirmProvider`/`useConfirm`, `useIsMobile`, `.imm-glass-strong`), janelas que mudaram, `ui/modal.tsx` agora só de Finanças, `confirm()` trocados, sem migração.
- [ ] **Step 2:** `docs/design/README.md`: na nota "Peças imersivas", acrescentar `GlassSheet`/`SheetFooter`/`useConfirm` e a regra "janela nova das áreas usa `GlassSheet`; confirmação usa `useConfirm`, nunca `confirm()`".
- [ ] **Step 3: Commit**

```bash
git add HANDOFF.md docs/design/README.md
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "docs: Onda 24 no HANDOFF e no guia de design"
```
