# Teclado no celular: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a gaveta do celular senta em cima do teclado (sem pular, sem vão, sem sair da tela), as barras fixas somem enquanto se digita e nenhum formulário abre o teclado sozinho no celular.

**Architecture:** uma função pura (`src/lib/keyboard.ts`) calcula a cobertura do teclado e se ele está aberto. Um vigia único (`KeyboardWatcher`, no layout raiz) aplica o resultado no `<html>` como `--kb`, `--vvh` e `data-keyboard="open"`. A gaveta (Vaul com `repositionInputs={false}`) e as barras leem isso por CSS. O `autoFocus` passa por um hook que só liga no computador.

**Tech Stack:** Next 16 App Router, React 19, Tailwind v4, Vaul 1.1.2, `node --test` com `scripts/ts-hooks.mjs`.

Spec: `docs/superpowers/specs/2026-12-16-teclado-celular-design.md`.

## Global Constraints

- Nunca usar `—` nem `–` em texto visível ao usuário (e nem em comentários novos): `rg "—|–" src` deve continuar sem resultado nos arquivos tocados.
- Commits com `git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit`, mensagem terminando em `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Trabalhar num worktree próprio, no branch `onda39-teclado` (outras sessões usam a pasta principal). Merge e push só com o OK do dono.
- Testes no navegador usam a conta real do dono: abrir janelas e digitar é permitido, **salvar não**. Nunca clicar em Importar.
- O computador (`md:` e acima) não muda de comportamento.
- Validação de cada task: `npm test`; ao fim, também `npm run build`.

---

### Task 0: Worktree

- [ ] **Step 1: Criar o worktree a partir da main**

```bash
cd /d/Projetos/Zenite/assistente-pessoal-v2
git worktree add ../wt-onda39-teclado -b onda39-teclado main
cd ../wt-onda39-teclado
cp ../assistente-pessoal-v2/.env.local .env.local
npm install --prefer-offline
```

Todas as tasks abaixo rodam dentro de `D:\Projetos\Zenite\wt-onda39-teclado`.

---

### Task 1: Conta do teclado (função pura + testes)

**Files:**
- Create: `src/lib/keyboard.ts`
- Test: `scripts/teclado.test.mjs`

**Interfaces:**
- Produces:
  - `keyboardInset(v: { innerHeight: number; vvHeight: number; vvOffsetTop: number }): number`
  - `isKeyboardOpen(v: { baselineHeight: number; vvHeight: number; editableFocused: boolean }): boolean`
  - `isEditableTarget(el: { tagName: string; type?: string; isContentEditable?: boolean } | null): boolean`
  - `KEYBOARD_MIN_DROP = 150`

- [ ] **Step 1: Escrever o teste que falha**

`scripts/teclado.test.mjs`:

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/teclado.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { keyboardInset, isKeyboardOpen, isEditableTarget } from "../src/lib/keyboard.ts";

test("keyboardInset: iPhone, teclado de 336 px sem deslocamento", () => {
  assert.equal(keyboardInset({ innerHeight: 844, vvHeight: 508, vvOffsetTop: 0 }), 336);
});

test("keyboardInset: iPhone com a tela deslocada 120 px pelo Safari", () => {
  assert.equal(keyboardInset({ innerHeight: 844, vvHeight: 508, vvOffsetTop: 120 }), 216);
});

test("keyboardInset: Android com resizes-content (a janela encolhe junto)", () => {
  assert.equal(keyboardInset({ innerHeight: 480, vvHeight: 480, vvOffsetTop: 0 }), 0);
});

test("keyboardInset: nunca negativo e sempre inteiro", () => {
  assert.equal(keyboardInset({ innerHeight: 500, vvHeight: 520, vvOffsetTop: 10 }), 0);
  assert.equal(keyboardInset({ innerHeight: 844, vvHeight: 507.6, vvOffsetTop: 0 }), 336);
});

test("isKeyboardOpen: queda de 300 px com campo focado abre", () => {
  assert.equal(isKeyboardOpen({ baselineHeight: 844, vvHeight: 544, editableFocused: true }), true);
});

test("isKeyboardOpen: queda de 90 px (barra do navegador) não abre", () => {
  assert.equal(isKeyboardOpen({ baselineHeight: 844, vvHeight: 754, editableFocused: true }), false);
});

test("isKeyboardOpen: sem campo focado não abre", () => {
  assert.equal(isKeyboardOpen({ baselineHeight: 844, vvHeight: 508, editableFocused: false }), false);
});

test("isEditableTarget: campos de texto contam, botões e caixas não", () => {
  assert.equal(isEditableTarget({ tagName: "INPUT", type: "text" }), true);
  assert.equal(isEditableTarget({ tagName: "INPUT", type: "" }), true);
  assert.equal(isEditableTarget({ tagName: "INPUT", type: "number" }), true);
  assert.equal(isEditableTarget({ tagName: "TEXTAREA" }), true);
  assert.equal(isEditableTarget({ tagName: "SELECT" }), true);
  assert.equal(isEditableTarget({ tagName: "DIV", isContentEditable: true }), true);
  assert.equal(isEditableTarget({ tagName: "INPUT", type: "checkbox" }), false);
  assert.equal(isEditableTarget({ tagName: "INPUT", type: "radio" }), false);
  assert.equal(isEditableTarget({ tagName: "INPUT", type: "button" }), false);
  assert.equal(isEditableTarget({ tagName: "BUTTON" }), false);
  assert.equal(isEditableTarget(null), false);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --import ./scripts/ts-hooks.mjs --test scripts/teclado.test.mjs`
Expected: FAIL (módulo `src/lib/keyboard.ts` não existe).

- [ ] **Step 3: Implementar**

`src/lib/keyboard.ts`:

```ts
/**
 * Conta do teclado do celular (Onda 39). Puro: sem React e sem DOM, para testar com node --test.
 * Quem aplica o resultado na tela é o KeyboardWatcher.
 */

/** Queda mínima da área visível para contar como teclado (a barra do navegador varia até ~100 px). */
export const KEYBOARD_MIN_DROP = 150;

/**
 * Quantos px da parte de baixo da janela de layout o teclado cobre. No iPhone a janela não encolhe,
 * então é a altura do teclado menos o deslocamento que o Safari faz. No Android com resizes-content
 * a janela encolhe junto e o resultado fica perto de 0.
 */
export function keyboardInset(v: { innerHeight: number; vvHeight: number; vvOffsetTop: number }): number {
  return Math.max(0, Math.round(v.innerHeight - v.vvHeight - v.vvOffsetTop));
}

/** Teclado aberto: um campo editável focado e a área visível bem abaixo da maior altura já vista. */
export function isKeyboardOpen(v: { baselineHeight: number; vvHeight: number; editableFocused: boolean }): boolean {
  return v.editableFocused && v.baselineHeight - v.vvHeight > KEYBOARD_MIN_DROP;
}

const NOT_TEXT = new Set(["checkbox", "radio", "range", "button", "submit", "reset", "color", "file", "image", "hidden"]);

/** O elemento abre o teclado do sistema ao receber foco? */
export function isEditableTarget(el: { tagName: string; type?: string; isContentEditable?: boolean } | null): boolean {
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName.toUpperCase();
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") return !NOT_TEXT.has((el.type ?? "").toLowerCase());
  return false;
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `node --import ./scripts/ts-hooks.mjs --test scripts/teclado.test.mjs`
Expected: PASS (8 testes). Depois `npm test` inteiro: tudo passa.

- [ ] **Step 5: Commit**

```bash
git add src/lib/keyboard.ts scripts/teclado.test.mjs
git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit -m "feat(celular): conta do teclado (cobertura e aberto), com testes

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Vigia do teclado, viewport do Android e altura dinâmica

**Files:**
- Create: `src/components/layout/keyboard-watcher.tsx`
- Modify: `src/app/layout.tsx` (viewport + montar o vigia)
- Modify: `src/app/globals.css` (regras de teclado aberto, fora de `@layer`)
- Modify: `src/app/(app)/layout.tsx:29` e as 4 telas de auth (`min-h-screen` → `min-h-dvh`)

**Interfaces:**
- Consumes: `keyboardInset`, `isKeyboardOpen`, `isEditableTarget` (Task 1).
- Produces (no `<html>`): `--kb` (px), `--vvh` (px), `data-keyboard="open"`. Atributos CSS: `[data-hide-on-keyboard]` (some com teclado aberto), `[data-keyboard-pad]` (folga de baixo vira 0.75rem com teclado aberto).

- [ ] **Step 1: Criar o vigia**

`src/components/layout/keyboard-watcher.tsx`:

```tsx
"use client";

import { useEffect } from "react";
import { isEditableTarget, isKeyboardOpen, keyboardInset } from "@/lib/keyboard";

/**
 * Vigia único do teclado do celular (Onda 39). Lê a área visível e grava no <html>:
 * --kb (quanto o teclado cobre), --vvh (altura visível) e data-keyboard="open".
 * Sem visualViewport (navegador antigo) não faz nada.
 */
export function KeyboardWatcher() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let baseWidth = 0;
    let baseHeight = 0;
    let frame = 0;

    const apply = () => {
      frame = 0;
      const width = Math.round(vv.width);
      if (width !== baseWidth) {
        // girou o aparelho (ou primeira leitura): a referência recomeça
        baseWidth = width;
        baseHeight = vv.height;
      } else if (vv.height > baseHeight) {
        baseHeight = vv.height;
      }
      const editableFocused = isEditableTarget(document.activeElement as HTMLElement | null);
      const open = isKeyboardOpen({ baselineHeight: baseHeight, vvHeight: vv.height, editableFocused });
      const kb = open ? keyboardInset({ innerHeight: window.innerHeight, vvHeight: vv.height, vvOffsetTop: vv.offsetTop }) : 0;
      root.style.setProperty("--kb", `${kb}px`);
      root.style.setProperty("--vvh", `${Math.round(vv.height)}px`);
      if (open) root.dataset.keyboard = "open";
      else delete root.dataset.keyboard;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };

    apply();
    vv.addEventListener("resize", schedule);
    vv.addEventListener("scroll", schedule);
    document.addEventListener("focusin", schedule);
    document.addEventListener("focusout", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      vv.removeEventListener("resize", schedule);
      vv.removeEventListener("scroll", schedule);
      document.removeEventListener("focusin", schedule);
      document.removeEventListener("focusout", schedule);
      root.style.removeProperty("--kb");
      root.style.removeProperty("--vvh");
      delete root.dataset.keyboard;
    };
  }, []);
  return null;
}
```

- [ ] **Step 2: Viewport e montagem no layout raiz**

Em `src/app/layout.tsx`:
- Adicionar o import: `import { KeyboardWatcher } from "@/components/layout/keyboard-watcher";`
- No `viewport`, depois de `userScalable: false,`:

```ts
  // Onda 39: no Android a tela encolhe quando o teclado abre (o Safari ignora; lá vale o KeyboardWatcher).
  interactiveWidget: "resizes-content",
```

- Depois de `<LockZoom />`, adicionar `<KeyboardWatcher />`.

- [ ] **Step 3: Regras de CSS**

No fim de `src/app/globals.css`, **fora de qualquer `@layer`** (CSS sem camada vence as utilities do Tailwind, então não precisa de `!important`):

```css
/* Onda 39: teclado do celular aberto (data-keyboard vem do KeyboardWatcher). */
html[data-keyboard="open"] [data-hide-on-keyboard] {
  display: none;
}
html[data-keyboard="open"] [data-keyboard-pad] {
  padding-bottom: 0.75rem;
}
```

- [ ] **Step 4: Altura dinâmica**

Trocar `min-h-screen` por `min-h-dvh` (só essa classe, o resto da linha fica igual) em:
- `src/app/(app)/layout.tsx:29` → `className="flex min-h-dvh md:h-screen md:overflow-hidden"`
- `src/app/(auth)/cadastro/page.tsx:12`
- `src/app/(auth)/login/page.tsx:26`
- `src/app/(auth)/recuperar-senha/page.tsx:17`
- `src/app/(auth)/redefinir-senha/page.tsx:7`

Conferir: `rg "min-h-screen" src` sem resultado.

- [ ] **Step 5: Testes e commit**

Run: `npm test` → tudo passa.

```bash
git add src/components/layout/keyboard-watcher.tsx src/app/layout.tsx src/app/globals.css "src/app/(app)/layout.tsx" "src/app/(auth)"
git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit -m "feat(celular): vigia do teclado, tela que encolhe no Android e altura dinâmica

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Gaveta do celular senta em cima do teclado

**Files:**
- Modify: `src/components/immersive/glass-sheet.tsx` (só `MobileSheet`)

**Interfaces:**
- Consumes: `--kb`, `--vvh`, `[data-keyboard-pad]` (Task 2); `isEditableTarget` (Task 1).

- [ ] **Step 1: Desligar a subida da Vaul**

No `<Drawer.Root` do `MobileSheet`, adicionar a prop `repositionInputs={false}` (ao lado de `open={open}`).

- [ ] **Step 2: Posição e altura pelo teclado**

No `<Drawer.Content`, tirar `max-h-[92dvh]` do `className` e adicionar:

```tsx
          style={{
            // Onda 39: senta em cima do teclado e cabe no espaço que sobra (KeyboardWatcher).
            // Sem transition aqui: um transition inline apagaria o da Vaul (transform da entrada).
            bottom: "var(--kb, 0px)",
            maxHeight: "min(92dvh, calc(var(--vvh, 100dvh) - env(safe-area-inset-top) - 0.5rem))",
          }}
```

(A Vaul repassa o `style` do `Drawer.Content`; ela só mexe em `transform` durante a animação e o arrasto.)

> Nota de desvio do spec: o spec previa uma transição de 150 ms no `bottom`. Ela fica de fora, porque
> qualquer `transition` inline substituiria a transição de `transform` da Vaul e quebraria a animação de
> entrada. O teclado do sistema já anima sozinho; a gaveta acompanha no quadro seguinte.

- [ ] **Step 3: Folga de baixo com o teclado aberto**

Adicionar `data-keyboard-pad` às duas áreas que hoje usam `env(safe-area-inset-bottom)`:
- a `div` rolável (a do `className={cn("min-h-0 flex-1 overflow-y-auto px-5", ...)}`), **só quando não há footer** (com footer ela usa `pb-5`, que fica). Usar `data-keyboard-pad={footer ? undefined : ""}`.
- a `div` do footer (`border-t border-white/10 px-5 pt-3 pb-[calc(...)]`): `data-keyboard-pad=""`.

- [ ] **Step 4: Campo tocado fica visível**

Na `div` rolável, adicionar `onFocus={revealField}`, e definir dentro de `MobileSheet` (antes do `return`):

```tsx
  // Onda 39: ao focar um campo, espera o teclado mudar a área visível (ou 300 ms) e rola o campo para a vista.
  const revealField = (e: React.FocusEvent<HTMLDivElement>) => {
    const field = e.target as HTMLElement;
    if (!isEditableTarget(field)) return;
    const vv = window.visualViewport;
    let done = false;
    const reveal = () => {
      if (done) return;
      done = true;
      vv?.removeEventListener("resize", reveal);
      requestAnimationFrame(() => field.scrollIntoView({ block: "nearest" }));
    };
    vv?.addEventListener("resize", reveal);
    setTimeout(reveal, 300);
  };
```

Import novo no topo: `import { isEditableTarget } from "@/lib/keyboard";`. O tipo `React.FocusEvent`: importar `type FocusEvent` de `"react"` junto dos outros e usar `FocusEvent<HTMLDivElement>`.

- [ ] **Step 5: Testes e commit**

Run: `npm test` → passa. `npx tsc --noEmit -p .` → sem erros novos no arquivo.

```bash
git add src/components/immersive/glass-sheet.tsx
git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit -m "fix(celular): gaveta senta em cima do teclado, sem a subida dupla da Vaul

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Barras fixas somem com o teclado

**Files:**
- Modify: `src/components/layout/bottom-nav.tsx` (o `<nav data-testid="bottom-nav">`)
- Modify: `src/components/gym/workout/workout-banner.tsx:74` (o `<Link href="/academia/treino">`)
- Modify: `src/components/gym/workout/workout-screen.tsx:401` (a `div` "base fixa: descanso e teclado")

**Interfaces:**
- Consumes: `[data-hide-on-keyboard]` (Task 2).

- [ ] **Step 1: Barra de baixo**

No `<nav aria-label="Navegação principal" data-testid="bottom-nav" ...>`, adicionar `data-hide-on-keyboard=""`.

- [ ] **Step 2: Faixa do treino**

No `<Link href="/academia/treino" className="fixed inset-x-3 ...">`, adicionar `data-hide-on-keyboard=""`.

- [ ] **Step 3: Base fixa do treino (só o descanso)**

Na `div` com `className={cn("fixed inset-x-0 z-50 mx-auto ...", keypadOpen ? ... : ...)}`, adicionar:

```tsx
          data-hide-on-keyboard={keypadOpen ? undefined : ""}
```

(O teclado numérico próprio do treino não é o do sistema: com ele aberto a base continua visível.)

- [ ] **Step 4: Testes e commit**

Run: `npm test` → passa.

```bash
git add src/components/layout/bottom-nav.tsx src/components/gym/workout/workout-banner.tsx src/components/gym/workout/workout-screen.tsx
git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit -m "fix(celular): barra de baixo e faixas do treino somem com o teclado aberto

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Teclado só ao tocar no celular

**Files:**
- Create: `src/hooks/use-desktop-autofocus.ts`
- Modify (um `autoFocus` em cada, dentro do componente indicado):
  - `src/components/calendar/event-modal.tsx:92` (em `EventModal`)
  - `src/components/finance/account-sheet.tsx:135` (em `BankForm`)
  - `src/components/finance/bill-form-sheet.tsx:123` (em `Form`)
  - `src/components/finance/card-installments.tsx:76` (em `CardInstallments`)
  - `src/components/finance/card-manager.tsx:108` (em `Form`)
  - `src/components/finance/categories-rules-sheet.tsx:65` (em `CategoriesRulesSheet`)
  - `src/components/finance/category-select.tsx:72` (em `CategorySelect`)
  - `src/components/finance/transaction-form-sheet.tsx:120` (em `Form`)
  - `src/components/gym/exercise-form.tsx:83` (em `ExerciseForm`, hoje `autoFocus={!seed}`)
  - `src/components/gym/folder-sheet.tsx:50` (em `FolderSheet`)
  - `src/components/gym/routine-screen.tsx:249` (em `RoutineEditor`, hoje `autoFocus={!routine}`)
  - `src/components/passwords/password-modal.tsx:74` (em `PasswordModal`)
  - `src/components/tasks/task-modal.tsx:89` (em `TaskModal`)
  - `src/components/ui/select-menu.tsx:104` (em `SelectMenu`)
- Não mexer: `src/components/immersive/confirm-dialog.tsx:99` (botão) e `src/components/finance/money-input.tsx` (só repassa a prop; ninguém passa `autoFocus` para ele hoje).

**Interfaces:**
- Produces: `useDesktopAutofocus(): boolean`.

- [ ] **Step 1: Criar o hook**

`src/hooks/use-desktop-autofocus.ts`:

```ts
"use client";

import { useIsMobile } from "./use-is-mobile";

/**
 * Onda 39: foco automático só no computador. No celular o teclado abria junto com a gaveta e ela
 * fugia da tela; lá o teclado só abre quando o usuário toca no campo.
 */
export function useDesktopAutofocus(): boolean {
  return useIsMobile() === false;
}
```

- [ ] **Step 2: Trocar cada `autoFocus`**

Em cada arquivo da lista, dentro do componente indicado:
1. Import: `import { useDesktopAutofocus } from "@/hooks/use-desktop-autofocus";`
2. Primeira linha do corpo do componente (antes de qualquer `return` condicional, para respeitar as regras de hooks): `const desktopFocus = useDesktopAutofocus();`
3. Trocar o atributo:
   - `autoFocus` → `autoFocus={desktopFocus}`
   - `autoFocus={!seed}` → `autoFocus={desktopFocus && !seed}`
   - `autoFocus={!routine}` → `autoFocus={desktopFocus && !routine}`

Exemplo (`src/components/tasks/task-modal.tsx`):

```tsx
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus={desktopFocus}
            placeholder="O que precisa ser feito?"
```

Se algum desses componentes já tiver `const isMobile = useIsMobile()`, mesmo assim use o hook novo (uma regra só, fácil de achar).

- [ ] **Step 3: Conferir**

Run: `rg -n "autoFocus" src --glob "*.tsx"`
Expected: só aparecem `autoFocus={desktopFocus...}`, o `autoFocus` do botão em `confirm-dialog.tsx` e as linhas de prop/repasse de `money-input.tsx`.

Run: `npm test` → passa.

- [ ] **Step 4: Commit**

```bash
git add src/hooks/use-desktop-autofocus.ts src/components
git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit -m "fix(celular): formulários não abrem o teclado sozinhos no celular

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Verificação no navegador, build e HANDOFF

**Files:**
- Modify: `HANDOFF.md` (data do topo, "Estado atual", nova seção 3.x da Onda 39)
- Modify: `docs/superpowers/specs/2026-12-16-teclado-celular-design.md` (registrar o desvio da transição)

- [ ] **Step 1: Build**

Run: `npm run build` → sem erros. `rg "—|–" src` → sem resultado nos arquivos tocados.

- [ ] **Step 2: Servidor de teste do worktree**

Acrescentar em `D:\Projetos\Zenite\.claude\launch.json` uma configuração `wt-onda39` com `npm run start -- -p 3006` (ou `dev`), `cwd` no worktree, porta 3006; subir com `preview_start`. Viewport `resize_window` 390x844.

- [ ] **Step 3: Android simulado (tela encolhe)**

Em Agenda, abrir "Novo evento": conferir que o campo Título **não** está focado. Focar por script (`document.querySelector('[placeholder="Nome do evento"]').focus()`), redimensionar para 390x480 e conferir por `javascript_tool`:
- `document.documentElement.dataset.keyboard === "open"`;
- `getComputedStyle(document.querySelector('[data-testid="bottom-nav"]')).display === "none"`;
- a gaveta (`[data-vaul-drawer]`) tem `getBoundingClientRect().top >= 0` e `bottom <= innerHeight`;
- o botão primário do rodapé está dentro da tela.

Voltar para 390x844 e conferir que `data-keyboard` saiu e a barra voltou.

- [ ] **Step 4: iPhone simulado (teclado cobre a tela)**

Em 390x844, com a gaveta aberta e um campo focado, forjar o teclado:

```js
const vv = window.visualViewport;
Object.defineProperty(vv, "height", { configurable: true, get: () => 508 });
Object.defineProperty(vv, "offsetTop", { configurable: true, get: () => 0 });
vv.dispatchEvent(new Event("resize"));
```

Depois de um quadro, conferir:
- `getComputedStyle(document.documentElement).getPropertyValue("--kb") === "336px"`;
- `[data-vaul-drawer]`: `bottom` do retângulo igual a `844 - 336 = 508` (tolerância de 1 px), `top >= 0`;
- `drawer.style.height` vazio (a Vaul não mexeu na altura).

Repetir com `offsetTop` 120 (espera `--kb` 216px). Desfazer com `delete vv.height; delete vv.offsetTop; vv.dispatchEvent(new Event("resize"))`.

Fazer nas janelas: Novo evento, Nova tarefa, Novo lançamento. **Não salvar nada.** Tirar um screenshot de cada estado para o dono.

- [ ] **Step 5: Computador intacto**

`resize_window` desktop: abrir Nova tarefa e conferir que o Título recebe foco sozinho e a janela centralizada continua igual.

- [ ] **Step 6: HANDOFF, spec e commit**

- `HANDOFF.md`: data do topo 16/12/2026; em "Estado atual" citar a Onda 39; nova seção com o que mudou e por quê, os arquivos, "sem migração", branch `onda39-teclado`, e a pendência: conferir no iPhone (app instalado) e num Android.
- Spec: na seção 2, trocar a frase da transição de 150 ms por "sem transição no `bottom`: um `transition` inline apagaria o da Vaul".

```bash
git add HANDOFF.md docs/superpowers/specs/2026-12-16-teclado-celular-design.md
git -c user.name=pedro_vviana -c user.email=pedrovvp12@gmail.com commit -m "docs: HANDOFF da Onda 39 (teclado no celular)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 7: Entregar ao dono**

Resumo com os screenshots, e a pergunta: publicar uma versão de teste (preview da Vercel) para ele conferir no iPhone antes do merge, ou mesclar direto. Merge e push só com o OK dele. Depois do OK, registrar também na nota `D:\SegundoCerebro\Projetos\Zênite.md` (data 16/12/2026).
