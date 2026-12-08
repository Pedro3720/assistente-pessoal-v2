# Onda 27: seletores de vidro e detalhes. Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar os seletores nativos de data, hora, lista e caixa de marcar por componentes de vidro. Corrigir os painéis flutuantes na gaveta do celular e resolver os pequenos detalhes visuais do spec.

**Architecture:**
- Um `FloatingPanel` comum (portal, posição, Esc e clique fora) serve ao `DateField`, ao `TimeField`, ao `SelectMenu` e ao `IconPicker`.
- Na gaveta do celular, o painel abre numa camada dentro do `Drawer.Content`, oferecida pelo `GlassSheet` via contexto. Fora dela, abre no `body`.
- As funções puras de data ficam em `src/lib/dates.ts`, testadas com `node --test`.

**Tech Stack:** Next.js 16, React 19, TS strict, Tailwind v4 (com container queries nativas), lucide-react, vaul. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-08-onda27-seletores-e-detalhes-design.md`

## Global Constraints

- **Travessão:** NUNCA usar `—` nem `–` em texto visível. Antes de cada commit, rodar `rg "—|–" src` sem resultado novo.
- **Datas:**
  - só strings `YYYY-MM-DD` montadas com `Date.UTC` e `getUTC*`;
  - nunca `toISOString()` sobre data local;
  - o fuso é `America/Sao_Paulo`.
- **Classes de referência:**
  - campos usam `GLASS_FIELD` de `@/components/immersive`;
  - o painel flutuante usa `rounded-2xl border border-white/15 bg-[rgb(12_16_26/0.97)] p-1 text-white shadow-2xl backdrop-blur-xl`.
- **Portal:**
  - todo painel em portal leva `data-portal-root` e `data-vaul-no-drag`;
  - o Esc do painel é ouvido na captura da `window`, com `stopPropagation`, e fecha só o painel.
- **Validação:** `npm run build` sem erro (não há framework de testes de UI). As funções puras são testadas com `node --test scripts/dates.test.mjs`.
- **Commits:**
  - usar `git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit`;
  - a mensagem em pt-BR termina com a linha `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
  - o branch é `onda27-seletores`.
- **Fora do escopo:**
  - "atrasada pela hora";
  - o Lottie/CSP;
  - intervalo de datas;
  - migração de banco.

## Mapa de arquivos

| Arquivo | Papel |
|---|---|
| `src/lib/dates.ts` | + `addDaysISO`, `monthGrid`, `monthTitle`, `parseTime`, `slotIndex`, `nowTimeSP` |
| `scripts/dates.test.mjs` (novo) | testes das funções puras (`node --test`) |
| `src/components/immersive/glass-sheet.tsx` | + `SheetLayerContext`/`useSheetLayer`, camada dentro do `Drawer.Content` |
| `src/components/immersive/index.ts` | exporta `useSheetLayer` |
| `src/components/ui/floating-panel.tsx` (novo) | painel flutuante comum |
| `src/components/ui/select-menu.tsx` | passa a usar `FloatingPanel` |
| `src/components/ui/icon-picker.tsx` | passa a usar `FloatingPanel` |
| `src/components/ui/date-field.tsx` (novo) | seletor de data |
| `src/components/ui/time-field.tsx` (novo) | seletor de hora |
| `src/components/ui/glass-checkbox.tsx` (novo) | caixa de marcar de vidro |
| `src/components/tasks/task-modal.tsx` | data, hora, categoria e lembrete novos |
| `src/components/calendar/event-modal.tsx` | datas, horas e lembrete novos |
| `src/components/finance/{transaction-form-sheet,transaction-sheet,bill-form-sheet,pay-invoice-sheet,import-modal}.tsx` | datas e caixas de marcar novas |
| `src/app/globals.css` | rolagem fina global |
| `src/components/profile/profile-form.tsx` | largura e botão |
| `src/components/suggestions/suggestions-view.tsx` | `resize-none` |
| `src/components/calendar/calendar-view.tsx` | `@container` nas células |
| `src/components/immersive/hero-action.tsx`, `src/components/appearance/background-button.tsx`, `src/components/calendar/google-connect-button.tsx`, `src/components/calendar/google-import-button.tsx`, `src/app/(app)/page.tsx` | topo no celular |
| `src/components/tasks/tasks-view.tsx` | `id` do `DndContext` |

---

### Task 1: funções de data puras e testes

**Files:**
- Modify: `src/lib/dates.ts` (acrescentar no fim)
- Create: `scripts/dates.test.mjs`

**Interfaces:**
- Produces:
  - `addDaysISO(iso: string, n: number): string`
  - `monthGrid(year: number, month: number): string[]` (42 itens, começa no domingo)
  - `monthTitle(year: number, month: number): string` ("Dezembro 2026")
  - `parseTime(text: string): string | null`
  - `slotIndex(hhmm: string): number` (0 a 95)
  - `nowTimeSP(): string` ("HH:MM")
  - Já existem e serão usadas: `todayISO()`, `shiftMonth(y, m, offset)`, `monthBounds(y, m)`, `formatDateBR(iso)`.

- [ ] **Step 1: escrever o teste que falha**

Criar `scripts/dates.test.mjs`. Ele é `.mjs` de propósito: o `tsconfig` inclui só `**/*.ts(x)`, então o build não tenta checar este arquivo. O Node 26 tira os tipos do `.ts` importado sozinho.

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDaysISO, monthGrid, monthTitle, parseTime, slotIndex, nowTimeSP } from "../src/lib/dates.ts";

test("addDaysISO cruza mês e ano", () => {
  assert.equal(addDaysISO("2026-12-31", 1), "2027-01-01");
  assert.equal(addDaysISO("2026-03-01", -1), "2026-02-28");
  assert.equal(addDaysISO("2026-12-08", 0), "2026-12-08");
});

test("monthGrid: 42 dias começando no domingo", () => {
  const g = monthGrid(2026, 12); // 1/12/2026 é terça
  assert.equal(g.length, 42);
  assert.equal(g[0], "2026-11-29");
  assert.equal(g[2], "2026-12-01");
  assert.equal(g[41], "2027-01-09");
  const f = monthGrid(2026, 2); // 1/2/2026 é domingo
  assert.equal(f[0], "2026-02-01");
});

test("monthTitle", () => {
  assert.equal(monthTitle(2026, 12), "Dezembro 2026");
  assert.equal(monthTitle(2027, 3), "Março 2027");
});

test("parseTime normaliza e recusa lixo", () => {
  assert.equal(parseTime("9"), "09:00");
  assert.equal(parseTime("930"), "09:30");
  assert.equal(parseTime("1430"), "14:30");
  assert.equal(parseTime("14:3"), "14:30");
  assert.equal(parseTime("14h"), "14:00");
  assert.equal(parseTime("14h30"), "14:30");
  assert.equal(parseTime(" 08:05 "), "08:05");
  assert.equal(parseTime(""), "");
  assert.equal(parseTime("25:00"), null);
  assert.equal(parseTime("12:60"), null);
  assert.equal(parseTime("abc"), null);
  assert.equal(parseTime("12345"), null);
});

test("slotIndex arredonda para 15 minutos", () => {
  assert.equal(slotIndex("00:00"), 0);
  assert.equal(slotIndex("14:30"), 58);
  assert.equal(slotIndex("14:07"), 56);
  assert.equal(slotIndex("14:08"), 57);
  assert.equal(slotIndex("23:55"), 0);
});

test("nowTimeSP tem formato HH:MM", () => {
  assert.match(nowTimeSP(), /^([01]\d|2[0-3]):[0-5]\d$/);
});
```

- [ ] **Step 2: rodar e ver falhar**

Rodar `node --test scripts/dates.test.mjs`. O esperado é FAIL com `SyntaxError: The requested module '../src/lib/dates.ts' does not provide an export named 'addDaysISO'`.

- [ ] **Step 3: implementar (acrescentar no fim de `src/lib/dates.ts`)**

```ts
/** Soma n dias a 'YYYY-MM-DD' (conta em UTC, sem fuso): ("2026-12-31", 1) → "2027-01-01". */
export function addDaysISO(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

/** As 42 datas (6 semanas, começando no domingo) da grade de um mês. */
export function monthGrid(year: number, month: number): string[] {
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const weekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const start = addDaysISO(first, -weekday);
  return Array.from({ length: 42 }, (_, i) => addDaysISO(start, i));
}

/** Título do mês para o calendário: (2026, 12) → "Dezembro 2026". */
export function monthTitle(year: number, month: number): string {
  const label = monthLabel(year, month).replace(" de ", " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * Normaliza uma hora digitada: "9" → "09:00", "930" → "09:30", "1430" → "14:30",
 * "14:3" → "14:30", "14h" → "14:00", "" → "" (sem hora). Inválida → null.
 */
export function parseTime(text: string): string | null {
  const t = text.trim().toLowerCase();
  if (t === "") return "";
  let h: number;
  let m: number;
  const sep = t.match(/^(\d{1,2})\s*[:h]\s*(\d{0,2})$/);
  if (sep) {
    h = Number(sep[1]);
    m = sep[2] === "" ? 0 : Number(sep[2].length === 1 ? `${sep[2]}0` : sep[2]);
  } else if (/^\d{1,4}$/.test(t)) {
    h = Number(t.length <= 2 ? t : t.slice(0, -2));
    m = t.length <= 2 ? 0 : Number(t.slice(-2));
  } else {
    return null;
  }
  if (h > 23 || m > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Índice (0 a 95) do horário de 15 em 15 minutos mais próximo de "HH:MM" (23:53 em diante volta a 0). */
export function slotIndex(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return Math.round((h * 60 + m) / 15) % 96;
}

/** Hora atual em São Paulo, "HH:MM". */
export function nowTimeSP(): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
}
```

- [ ] **Step 4: rodar e ver passar**

Rodar `node --test scripts/dates.test.mjs`. O esperado é `# pass 6` e `# fail 0`.

- [ ] **Step 5: commit**

```bash
git add src/lib/dates.ts scripts/dates.test.mjs
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(datas): grade do mês, título, hora digitada e horário de 15 em 15

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: camada da gaveta e `FloatingPanel`, com `SelectMenu` e `IconPicker` migrados

Esta task corrige o bug de hoje: na gaveta do celular, tocar numa opção do `SelectMenu` não faz nada, e o Esc fecha o seletor e a janela juntos.

**Files:**
- Modify: `src/components/immersive/glass-sheet.tsx`
- Modify: `src/components/immersive/index.ts`
- Create: `src/components/ui/floating-panel.tsx`
- Modify: `src/components/ui/select-menu.tsx`
- Modify: `src/components/ui/icon-picker.tsx`

**Interfaces:**
- Produces:
  - `useSheetLayer(): HTMLElement | null`, exportado de `@/components/immersive`.
  - O componente abaixo, de `@/components/ui/floating-panel`:

    ```ts
    FloatingPanel(props: {
      open: boolean;
      anchorRef: React.RefObject<HTMLElement | null>;
      onClose: () => void;
      height: number;
      width?: number | "anchor";
      role?: string;
      label?: string;
      className?: string;
      panelRef?: React.RefObject<HTMLDivElement | null>;
      children: React.ReactNode;
    })
    ```

- [ ] **Step 1: camada no `GlassSheet` do celular**

Em `src/components/immersive/glass-sheet.tsx`:

(a) Logo abaixo de `const SheetCloseContext = ...`, acrescentar:

```tsx
const SheetLayerContext = createContext<HTMLElement | null>(null);

/**
 * Camada para painéis flutuantes (seletores) dentro da gaveta do celular. A gaveta (vaul, base
 * Radix Dialog) deixa o body com pointer-events: none e prende foco e rolagem nela: um painel em
 * portal no body fica sem toque. Dentro da gaveta devolve a camada; fora dela, null (usa o body).
 */
export function useSheetLayer(): HTMLElement | null {
  return useContext(SheetLayerContext);
}
```

(b) Em `MobileSheet`, logo depois de `const close = useDrawerClose(setOpen, onClose);`, criar o estado da camada:

```tsx
  const [layer, setLayer] = useState<HTMLDivElement | null>(null);
```

(c) Ainda em `MobileSheet`, envolver o conteúdo com o provider e acrescentar a camada como último filho do `Drawer.Content`, depois do bloco `{footer && (...)}`:

```tsx
          {footer && (
            <div className="border-t border-white/10 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">{footer}</div>
          )}
          <div ref={setLayer} className="pointer-events-none absolute inset-0 z-10" />
```

(d) Trocar `<SheetCloseContext.Provider value={close}>` do `MobileSheet` por:

```tsx
    <SheetCloseContext.Provider value={close}>
    <SheetLayerContext.Provider value={layer}>
```

(e) Fechar o provider antes de `</SheetCloseContext.Provider>`:

```tsx
    </SheetLayerContext.Provider>
    </SheetCloseContext.Provider>
```

O `DesktopSheet` não muda. No PC o painel continua no `body`, porque o cartão tem `overflow-hidden` e cortaria o painel.

- [ ] **Step 2: exportar**

Em `src/components/immersive/index.ts`, trocar a linha:

```ts
export { GlassSheet, SheetFooter, useSheetClose } from "./glass-sheet";
```

por:

```ts
export { GlassSheet, SheetFooter, useSheetClose, useSheetLayer } from "./glass-sheet";
```

- [ ] **Step 3: criar `src/components/ui/floating-panel.tsx`**

```tsx
"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useSheetLayer } from "@/components/immersive";
import { cn } from "@/lib/utils";

export const FLOATING_PANEL =
  "rounded-2xl border border-white/15 bg-[rgb(12_16_26/0.97)] p-1 text-white shadow-2xl backdrop-blur-xl";

type Pos = { top?: number; bottom?: number; left: number; width: number };

/**
 * Painel flutuante dos seletores (data, hora, SelectMenu, IconPicker). Abre sob o campo (ou acima,
 * se não couber), acompanha rolagem e redimensionamento e fecha com Esc ou clique fora.
 * No PC vai em portal no body (fixed); na gaveta do celular vai na camada da gaveta (absolute),
 * senão o vaul deixa o painel sem toque.
 */
export function FloatingPanel({
  open,
  anchorRef,
  onClose,
  height,
  width,
  role = "dialog",
  label,
  className,
  panelRef,
  children,
}: {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  /** Esc ou clique fora */
  onClose: () => void;
  /** altura máxima do painel; também decide se abre para cima */
  height: number;
  /** padrão: largura do campo, no mínimo 220; "anchor": exatamente a do campo */
  width?: number | "anchor";
  role?: string;
  label?: string;
  className?: string;
  panelRef?: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const layer = useSheetLayer();
  const ownRef = useRef<HTMLDivElement>(null);
  const ref = panelRef ?? ownRef;
  const [pos, setPos] = useState<Pos | null>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const a = anchorRef.current;
      if (!a) return;
      const r = a.getBoundingClientRect();
      const w = width === "anchor" ? r.width : (width ?? Math.max(r.width, 220));
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const left = Math.max(8, Math.min(r.left, vw - w - 8));
      const up = vh - r.bottom < height + 8 && r.top > vh - r.bottom;
      // na gaveta o painel é absolute dentro da camada: desconta o retângulo dela
      const o = layer?.getBoundingClientRect() ?? { top: 0, left: 0, bottom: vh };
      setPos(
        up
          ? { bottom: o.bottom - r.top + 6, left: left - o.left, width: w }
          : { top: r.bottom + 6 - o.top, left: left - o.left, width: w }
      );
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, anchorRef, width, height, layer]);

  useEffect(() => {
    if (!open) return;
    // captura na window: roda antes do Esc do GlassSheet (document) e do Radix, e para ali
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      closeRef.current();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchorRef.current?.contains(t)) return;
      closeRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [open, anchorRef, ref]);

  if (!open || !pos || typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={ref}
      role={role}
      aria-label={label}
      // data-portal-root: o useOutsideClick (carteira de cartões) e o GlassSheet não contam como clique fora
      data-portal-root
      // a gaveta do vaul não arrasta quando o gesto começa aqui (rolar a lista)
      data-vaul-no-drag
      style={{ top: pos.top, bottom: pos.bottom, left: pos.left, width: pos.width, maxHeight: height }}
      className={cn(layer ? "pointer-events-auto absolute" : "fixed z-[110]", FLOATING_PANEL, className)}
    >
      {children}
    </div>,
    layer ?? document.body
  );
}
```

- [ ] **Step 4: migrar o `SelectMenu`**

Reescrever `src/components/ui/select-menu.tsx` inteiro. As props públicas e o conteúdo do painel ficam iguais.

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Pencil } from "lucide-react";
import { GLASS_FIELD } from "@/components/immersive";
import { cn } from "@/lib/utils";
import { EntityIcon } from "./entity-icon";
import { FloatingPanel } from "./floating-panel";

export type SelectOption = {
  value: string;
  label: string;
  /** valor da coluna `icon`: nome de ícone, "bank:<slug>" ou emoji legado */
  icon?: string;
  color?: string;
};

/**
 * Seletor com painel próprio (FloatingPanel), no lugar do <select> nativo: mostra ícone e cor de
 * cada opção e aceita um rodapé (usado para "Nova categoria") e edição por item.
 */
export function SelectMenu({
  value,
  options,
  onChange,
  placeholder = "Selecionar",
  disabled = false,
  className = "",
  footer,
  onEditOption,
  autoOpen = false,
  onClose,
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  footer?: React.ReactNode;
  onEditOption?: (opt: SelectOption) => void;
  /** abre o painel assim que monta; usado por quem troca um rótulo por um seletor no lugar */
  autoOpen?: boolean;
  /** dispara quando o painel fecha sem o usuário escolher uma opção (Escape, clique fora ou o próprio botão) */
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(autoOpen);
  const [busca, setBusca] = useState("");
  const btnRef = useRef<HTMLButtonElement>(null);

  // a busca só existe em lista longa; zera ao fechar para não guardar filtro
  const comBusca = options.length > 8;
  useEffect(() => {
    if (!open) setBusca("");
  }, [open]);
  const visiveis =
    comBusca && busca.trim()
      ? options.filter((o) => o.label.toLowerCase().includes(busca.trim().toLowerCase()))
      : options;

  // fecha "sem escolha" (Escape, clique fora ou o próprio botão): distinto do fechamento ao clicar
  // numa opção, por isso só este caminho avisa onClose (quem chama volta ao estado anterior).
  const closeSemEscolha = () => {
    setOpen(false);
    onClose?.();
  };

  const selected = options.find((o) => o.value === value);
  const altura = Math.min(320, options.length * 40 + (footer ? 56 : 0) + (comBusca ? 44 : 0) + 16);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={() => (open ? closeSemEscolha() : setOpen(true))}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(GLASS_FIELD, "flex items-center justify-between gap-2 text-left disabled:opacity-50", className)}
      >
        {selected?.color && (
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: selected.color }} />
        )}
        {selected?.icon && <EntityIcon value={selected.icon} className="h-4 w-4 rounded-full" size={14} />}
        <span className={`min-w-0 flex-1 truncate text-left ${selected ? "" : "text-white/60"}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className="h-3 w-3 shrink-0 text-white/60" />
      </button>

      <FloatingPanel
        open={open}
        anchorRef={btnRef}
        onClose={closeSemEscolha}
        height={altura}
        role="listbox"
        className="max-h-80 overflow-y-auto"
      >
        {comBusca && (
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            autoFocus
            placeholder="Buscar..."
            className={cn(GLASS_FIELD, "mb-1 py-1.5 text-xs")}
          />
        )}
        {visiveis.length === 0 && <p className="px-2 py-3 text-center text-xs text-white/60">Nada encontrado.</p>}
        {visiveis.map((o) => (
          <div key={o.value} className="group flex items-center gap-1">
            <button
              type="button"
              role="option"
              aria-selected={o.value === value}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
              className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left text-xs hover:bg-white/10"
            >
              {o.color && <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: o.color }} />}
              {o.icon && <EntityIcon value={o.icon} className="h-4 w-4 rounded-full" size={14} />}
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              {o.value === value && <Check className="h-3.5 w-3.5 shrink-0 text-white" />}
            </button>
            {onEditOption && o.value !== "" && (
              <button
                type="button"
                onClick={() => onEditOption(o)}
                aria-label={`Editar ${o.label}`}
                className="shrink-0 rounded p-1.5 text-white/60 opacity-0 transition-opacity hover:bg-white/10 hover:text-white group-hover:opacity-100"
              >
                <Pencil className="h-3 w-3" />
              </button>
            )}
          </div>
        ))}
        {footer && <div className="mt-1 border-t border-white/10 pt-1">{footer}</div>}
      </FloatingPanel>
    </>
  );
}
```

- [ ] **Step 5: migrar o `IconPicker`**

Em `src/components/ui/icon-picker.tsx`:

(a) Trocar as duas primeiras importações:

```tsx
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
```

por:

```tsx
import { useEffect, useRef, useState } from "react";
import { FloatingPanel } from "./floating-panel";
```

(b) Apagar:
- `const [mounted, setMounted] = useState(false);`
- `const [pos, setPos] = useState({ top: 0, left: 0, width: 0 });`
- `const panelRef = useRef<HTMLDivElement>(null);`
- `useEffect(() => setMounted(true), []);`
- o `useLayoutEffect` inteiro que calcula `pos`;
- o `useEffect` inteiro de `keydown`/`mousedown`.

Manter o `useEffect` que zera a `busca` ao fechar.

(c) Trocar o bloco que começa em `{mounted &&` e termina em `document.body\n        )}` por:

```tsx
      <FloatingPanel
        open={open}
        anchorRef={btnRef}
        onClose={() => setOpen(false)}
        height={340}
        width={typeof window === "undefined" ? 320 : Math.min(320, window.innerWidth - 16)}
        label="Escolher ícone"
        className="z-[120] p-2"
      >
        {/* conteúdo igual ao de antes: abas (withBanks), campo Buscar e a lista max-h-64 */}
      </FloatingPanel>
```

O comentário acima é só para localizar: dentro do `FloatingPanel` vai **exatamente** o conteúdo que hoje está dentro do `<div ref={panelRef} ...>`. Isso vale do `{withBanks && (` até o fechamento do `<div className="max-h-64 overflow-y-auto">`, sem alterar nada. Remover o comentário depois de colar.

- [ ] **Step 6: build**

Rodar `npm run build`. O esperado é `✓ Compiled successfully`, sem erro de tipo.

- [ ] **Step 7: conferir no navegador (375px)**

Subir o servidor `zenite` do `.claude/launch.json`, emular 375×812 e conferir:
- em Finanças → "Novo lançamento" → Categoria, tocar em "Alimentação" faz a categoria mudar (hoje não muda);
- no PC, Esc com o seletor aberto fecha só o seletor e a janela continua aberta;
- em Contas e cartões, o seletor de ícone de uma conta abre e escolhe.

- [ ] **Step 8: commit**

```bash
git add src/components/immersive/glass-sheet.tsx src/components/immersive/index.ts src/components/ui/floating-panel.tsx src/components/ui/select-menu.tsx src/components/ui/icon-picker.tsx
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "fix(seletores): painel flutuante comum, toque na gaveta do celular e Esc fecha só o seletor

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: `DateField`, `TimeField` e `GlassCheckbox`

**Files:**
- Create: `src/components/ui/date-field.tsx`
- Create: `src/components/ui/time-field.tsx`
- Create: `src/components/ui/glass-checkbox.tsx`

**Interfaces:**
- Consumes:
  - da Task 1: `addDaysISO`, `monthGrid`, `monthTitle`, `parseTime`, `slotIndex` e `nowTimeSP`, e as já existentes `todayISO`, `shiftMonth`, `monthBounds` e `formatDateBR` (`@/lib/dates`);
  - da Task 2: `FloatingPanel` (`./floating-panel`).
- Produces:
  - `DateField({ value, onChange, placeholder?, clearable?, disabled?, className?, "aria-label"? })`, com `value` em `"YYYY-MM-DD" | ""`;
  - `TimeField({ value, onChange, placeholder?, disabled?, title?, className?, "aria-label"? })`, com `value` em `"HH:MM" | ""`;
  - `GlassCheckbox({ checked, onChange(checked: boolean), disabled?, "aria-label"?, className? })`.

- [ ] **Step 1: criar `src/components/ui/date-field.tsx`**

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { GLASS_FIELD } from "@/components/immersive";
import { addDaysISO, formatDateBR, monthBounds, monthGrid, monthTitle, shiftMonth, todayISO } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { FloatingPanel } from "./floating-panel";

const WEEK = ["D", "S", "T", "Q", "Q", "S", "S"];
const NAV =
  "grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white";
const LINK = "rounded-full px-3 py-1.5 text-xs font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white";
const STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

function ym(iso: string) {
  const [year, month] = iso.split("-").map(Number);
  return { year, month };
}

/** Seletor de data de vidro (Onda 27), no lugar do <input type="date">. Valor em "YYYY-MM-DD" ou "". */
export function DateField({
  value,
  onChange,
  placeholder = "Escolher data",
  clearable = false,
  disabled = false,
  className,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** mostra "Limpar" no painel (data opcional) */
  clearable?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => ym(value || todayISO()));
  const [focus, setFocus] = useState(value || todayISO());
  const today = todayISO();

  function openPanel() {
    const base = value || todayISO();
    setView(ym(base));
    setFocus(base);
    setOpen(true);
  }
  function close() {
    setOpen(false);
    btnRef.current?.focus();
  }
  function pick(iso: string) {
    onChange(iso);
    close();
  }
  function focusDay(iso: string) {
    requestAnimationFrame(() => gridRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${iso}"]`)?.focus());
  }
  function moveFocus(iso: string) {
    setFocus(iso);
    setView(ym(iso));
    focusDay(iso);
  }

  // ao abrir, o foco vai para o dia escolhido (ou hoje), para o teclado já funcionar
  useEffect(() => {
    if (open) focusDay(focus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function onGridKey(e: React.KeyboardEvent) {
    const step = STEP[e.key];
    if (step !== undefined) {
      e.preventDefault();
      moveFocus(addDaysISO(focus, step));
      return;
    }
    if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const [y, m, d] = focus.split("-").map(Number);
      const t = shiftMonth(y, m, e.key === "PageUp" ? -1 : 1);
      const last = Number(monthBounds(t.year, t.month).end.slice(8));
      moveFocus(`${t.year}-${String(t.month).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`);
    }
  }

  const days = monthGrid(view.year, view.month);
  const prefix = `${view.year}-${String(view.month).padStart(2, "0")}`;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : openPanel())}
        className={cn(GLASS_FIELD, "flex items-center justify-between gap-2 text-left disabled:opacity-50", className)}
      >
        <span className={cn("num truncate", !value && "text-white/50")}>{value ? formatDateBR(value) : placeholder}</span>
        <CalendarDays className="h-4 w-4 shrink-0 text-white/60" />
      </button>

      <FloatingPanel open={open} anchorRef={btnRef} onClose={close} width={288} height={372} label="Escolher data">
        <div className="p-2">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-display text-sm font-bold text-white">{monthTitle(view.year, view.month)}</span>
            <div className="flex gap-1">
              <button type="button" aria-label="Mês anterior" onClick={() => setView(shiftMonth(view.year, view.month, -1))} className={NAV}>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" aria-label="Próximo mês" onClick={() => setView(shiftMonth(view.year, view.month, 1))} className={NAV}>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-white/50">
            {WEEK.map((w, i) => (
              <span key={i} className="py-1">{w}</span>
            ))}
          </div>
          <div ref={gridRef} onKeyDown={onGridKey} className="grid grid-cols-7 gap-0.5">
            {days.map((iso) => {
              const selected = iso === value;
              return (
                <button
                  key={iso}
                  type="button"
                  data-iso={iso}
                  tabIndex={iso === focus ? 0 : -1}
                  aria-label={formatDateBR(iso)}
                  aria-pressed={selected}
                  onClick={() => pick(iso)}
                  className={cn(
                    "num mx-auto grid h-9 w-9 place-items-center rounded-full text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/60",
                    selected ? "bg-white font-semibold text-[#0B1220]" : "text-white hover:bg-white/10",
                    !selected && iso === today && "ring-1 ring-white/40",
                    !selected && !iso.startsWith(prefix) && "text-white/30"
                  )}
                >
                  {Number(iso.slice(8))}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2">
            {clearable ? (
              <button type="button" onClick={() => pick("")} className={LINK}>Limpar</button>
            ) : (
              <span />
            )}
            <button type="button" onClick={() => pick(today)} className={LINK}>Hoje</button>
          </div>
        </div>
      </FloatingPanel>
    </>
  );
}
```

- [ ] **Step 2: criar `src/components/ui/time-field.tsx`**

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Clock } from "lucide-react";
import { GLASS_FIELD } from "@/components/immersive";
import { nowTimeSP, parseTime, slotIndex } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { FloatingPanel } from "./floating-panel";

const SLOTS = Array.from(
  { length: 96 },
  (_, i) => `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`
);

/**
 * Seletor de hora de vidro (Onda 27), no lugar do <input type="time">. Aceita digitar
 * ("1430" → "14:30", normalizado ao sair ou no Enter) e abre a lista de 15 em 15 minutos.
 * Valor em "HH:MM" ou "" (sem hora).
 */
export function TimeField({
  value,
  onChange,
  placeholder = "--:--",
  disabled = false,
  title,
  className,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  title?: string;
  className?: string;
  "aria-label"?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(value);
  const [edited, setEdited] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  // acompanha o valor de fora (ex.: limpar a data da tarefa zera a hora)
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setText(value);
  }

  function commit() {
    const v = parseTime(text);
    if (v === null) setText(value);
    else {
      setText(v);
      if (v !== value) onChange(v);
    }
    setEdited(false);
  }
  function choose(slot: string) {
    setText(slot);
    setEdited(false);
    if (slot !== value) onChange(slot);
    setOpen(false);
  }
  function openList() {
    if (disabled || open) return;
    setActive(slotIndex(value || nowTimeSP()));
    setOpen(true);
  }
  function scrollToIndex(i: number, center: boolean) {
    const list = listRef.current;
    const item = list?.children[i] as HTMLElement | undefined;
    if (!list || !item) return;
    if (center) list.scrollTop = item.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
    else if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }

  // ao abrir, a lista já vem rolada até o horário escolhido (ou o mais perto de agora)
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => scrollToIndex(active, true));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        openList();
        return;
      }
      const next = (active + (e.key === "ArrowDown" ? 1 : -1) + SLOTS.length) % SLOTS.length;
      setActive(next);
      scrollToIndex(next, false);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault(); // não envia o formulário da janela
      if (open && !edited && active >= 0) choose(SLOTS[active]);
      else {
        commit();
        setOpen(false);
      }
      return;
    }
    if (e.key === "Tab") {
      commit();
      setOpen(false);
    }
  }

  return (
    <div ref={wrapRef} className={cn("relative", className)} title={title}>
      <input
        type="text"
        inputMode="numeric"
        maxLength={5}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-label={ariaLabel}
        value={text}
        placeholder={placeholder}
        disabled={disabled}
        onFocus={openList}
        onClick={openList}
        onChange={(e) => {
          setText(e.target.value);
          setEdited(true);
        }}
        onBlur={commit}
        onKeyDown={onKey}
        className={cn(GLASS_FIELD, "num pr-9 disabled:opacity-50")}
      />
      <Clock className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60" />
      <FloatingPanel
        open={open}
        anchorRef={wrapRef}
        onClose={() => {
          commit();
          setOpen(false);
        }}
        width="anchor"
        height={240}
        role="listbox"
        label="Horários"
      >
        {/* mousedown sem default: o foco fica no campo, então clicar num horário não dispara o blur */}
        <div ref={listRef} onMouseDown={(e) => e.preventDefault()} className="relative max-h-[230px] overflow-y-auto">
          {SLOTS.map((s, i) => (
            <button
              key={s}
              type="button"
              tabIndex={-1}
              role="option"
              aria-selected={s === value}
              onClick={() => choose(s)}
              className={cn(
                "num flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-white transition-colors hover:bg-white/10",
                s === value && "bg-white/15 font-semibold",
                i === active && s !== value && "bg-white/10"
              )}
            >
              {s}
              {s === value && <Check className="h-3.5 w-3.5" />}
            </button>
          ))}
        </div>
      </FloatingPanel>
    </div>
  );
}
```

- [ ] **Step 3: criar `src/components/ui/glass-checkbox.tsx`**

```tsx
"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Caixa de marcar de vidro (Onda 27). O <input type="checkbox"> real fica invisível por cima
 * da caixa: guarda o clique, o foco, o espaço e o leitor de tela.
 */
export function GlassCheckbox({
  checked,
  onChange,
  disabled = false,
  "aria-label": ariaLabel,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  "aria-label"?: string;
  className?: string;
}) {
  return (
    <span className={cn("relative inline-flex h-[18px] w-[18px] shrink-0", className)}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      />
      <span
        aria-hidden
        className={cn(
          "pointer-events-none grid h-full w-full place-items-center rounded-md border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-white/40 peer-disabled:opacity-50",
          checked ? "border-white bg-white text-[#0B1220]" : "border-white/30 bg-white/10"
        )}
      >
        {checked && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
    </span>
  );
}
```

- [ ] **Step 4: build**

Rodar `npm run build`. O esperado é `✓ Compiled successfully`. Os componentes ainda não estão em uso, então o build só confere os tipos.

- [ ] **Step 5: commit**

```bash
git add src/components/ui/date-field.tsx src/components/ui/time-field.tsx src/components/ui/glass-checkbox.tsx
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(ui): seletores de data e hora e caixa de marcar de vidro

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Tarefa e Evento com os seletores novos

**Files:**
- Modify: `src/components/tasks/task-modal.tsx`
- Modify: `src/components/calendar/event-modal.tsx`

**Interfaces:**
- Consumes:
  - `DateField` e `TimeField` (Task 3);
  - `SelectMenu` e o tipo `SelectOption` (`@/components/ui/select-menu`), com as props `value`, `options`, `onChange` e `placeholder`.

- [ ] **Step 1: `task-modal.tsx`, importações**

Acrescentar depois de `import { GlassSheet, SheetFooter, GLASS_FIELD } from "@/components/immersive";`:

```tsx
import { DateField } from "@/components/ui/date-field";
import { TimeField } from "@/components/ui/time-field";
import { SelectMenu } from "@/components/ui/select-menu";
```

- [ ] **Step 2: `task-modal.tsx`, categoria**

Trocar o `<select ...>` da Categoria, do `<select` até `</select>`, por:

```tsx
          <SelectMenu
            value={categoryId === null ? "" : String(categoryId)}
            options={[
              { value: "", label: "Sem categoria" },
              ...categories.map((c) => ({ value: String(c.id), label: c.name, color: c.color })),
            ]}
            onChange={(v) => setCategoryId(v ? Number(v) : null)}
          />
```

Conferir em `src/types/task.ts` que `TaskCategory` tem `color: string`. Se o campo tiver outro nome, usar esse nome.

- [ ] **Step 3: `task-modal.tsx`, prazo**

Trocar o bloco `<div className="grid grid-cols-2 gap-3">`, que contém os dois `<input type="date">`/`<input type="time">`, por:

```tsx
          <div className="grid grid-cols-2 gap-3">
            <DateField
              value={dueOn}
              clearable
              aria-label="Data do prazo"
              onChange={(v) => {
                setDueOn(v);
                if (!v) {
                  setDueTime("");
                  setReminder(null);
                }
              }}
            />
            <TimeField
              value={dueTime}
              disabled={!dueOn}
              title={dueOn ? "Horário da tarefa" : "Escolha uma data primeiro"}
              aria-label="Horário do prazo"
              onChange={(v) => {
                setDueTime(v);
                // ao ganhar hora, já sugere 15 minutos antes; ao perder, zera
                setReminder(v ? (reminder ?? 15) : null);
              }}
            />
          </div>
```

- [ ] **Step 4: `task-modal.tsx`, lembrete**

Trocar o `<select>` do Lembrete por:

```tsx
            <SelectMenu
              value={reminder === null ? "" : String(reminder)}
              options={TASK_REMINDER_OPTIONS.map((o) => ({
                value: o.value === null ? "" : String(o.value),
                label: o.label,
              }))}
              onChange={(v) => setReminder(v === "" ? null : Number(v))}
            />
```

Se `cn` e `GLASS_FIELD` ficarem sem uso no arquivo, remover só o que ficou sem uso (o build/TS acusa import não usado só via lint, então conferir a olho).

- [ ] **Step 5: `event-modal.tsx`**

Acrescentar as importações depois da linha de `@/components/immersive`:

```tsx
import { DateField } from "@/components/ui/date-field";
import { TimeField } from "@/components/ui/time-field";
import { SelectMenu } from "@/components/ui/select-menu";
```

Trocar o bloco `<div className="grid grid-cols-2 gap-4">` de Início/Fim por:

```tsx
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-white/85">Início</label>
            <DateField value={startDate} onChange={setStartDate} aria-label="Data de início" />
            <TimeField value={startTime} onChange={setStartTime} aria-label="Hora de início" />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-white/85">Fim</label>
            <DateField value={endDate} onChange={setEndDate} aria-label="Data de fim" />
            <TimeField value={endTime} onChange={setEndTime} aria-label="Hora de fim" />
          </div>
        </div>
```

Trocar o `<select>` do Lembrete por:

```tsx
          <SelectMenu
            value={reminder === null ? "" : String(reminder)}
            options={REMINDER_OPTIONS.map((o) => ({ value: o.value === null ? "" : String(o.value), label: o.label }))}
            onChange={(v) => setReminder(v === "" ? null : Number(v))}
          />
```

O `TimeField` do evento pode ficar vazio se a pessoa apagar o texto. Conferir no `save()` do `event-modal.tsx` se já existe validação de hora vazia. Se não existir, acrescentar no começo do `save()`, depois da checagem do título:

```tsx
    if (!startTime || !endTime) {
      toast.error("Informe a hora de início e de fim.");
      return;
    }
```

- [ ] **Step 6: build e varredura**

Rodar `npm run build` e esperar sucesso. Depois rodar `rg "—|–" src/components/tasks/task-modal.tsx src/components/calendar/event-modal.tsx`, sem resultado.

- [ ] **Step 7: conferir no navegador**

Abrir "Nova tarefa" e "Novo evento", no PC e em 375px:
- o calendário abre;
- "Limpar" só aparece na tarefa e zera a hora;
- digitar `1430` na hora vira `14:30`;
- a lista abre perto da hora atual;
- categoria e lembrete abrem o painel de vidro;
- ao salvar uma tarefa de teste, a data e a hora aparecem certas na lista. Depois apagar a tarefa de teste.

- [ ] **Step 8: commit**

```bash
git add src/components/tasks/task-modal.tsx src/components/calendar/event-modal.tsx
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(tarefas,agenda): seletores de vidro de data, hora, categoria e lembrete

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Finanças com datas e caixas de marcar novas

**Files:**
- Modify: `src/components/finance/transaction-form-sheet.tsx` (campo Data, ~linha 126)
- Modify: `src/components/finance/transaction-sheet.tsx` (campo Data ~184, caixa da regra ~196)
- Modify: `src/components/finance/bill-form-sheet.tsx` (Vencimento ~129, Pausada ~144)
- Modify: `src/components/finance/pay-invoice-sheet.tsx` (Data ~73)
- Modify: `src/components/finance/import-modal.tsx` (caixas ~303 e ~322)

**Interfaces:**
- Consumes: `DateField` e `GlassCheckbox` (Task 3).

- [ ] **Step 1: datas**

Em cada um dos 4 arquivos, acrescentar `import { DateField } from "@/components/ui/date-field";` às importações e fazer a troca indicada.

`transaction-form-sheet.tsx`:

```tsx
        <label className="block space-y-1.5">
          <span className={LABEL}>Data</span>
          <input type="date" className={GLASS_FIELD} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
```

vira:

```tsx
        <div className="space-y-1.5">
          <span className={LABEL}>Data</span>
          <DateField value={date} onChange={setDate} aria-label="Data" />
        </div>
```

`transaction-sheet.tsx` e `pay-invoice-sheet.tsx`:

```tsx
<label className="block space-y-1.5"><span className={LABEL}>Data</span><input type="date" className={GLASS_FIELD} value={date} onChange={(e) => setDate(e.target.value)} /></label>
```

vira:

```tsx
<div className="space-y-1.5"><span className={LABEL}>Data</span><DateField value={date} onChange={setDate} aria-label="Data" /></div>
```

`bill-form-sheet.tsx`:

```tsx
<label className="block space-y-1.5"><span className={LABEL}>{repeat === "once" ? "Vencimento" : "Primeiro vencimento"}</span><input type="date" className={GLASS_FIELD} value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></label>
```

vira:

```tsx
<div className="space-y-1.5"><span className={LABEL}>{repeat === "once" ? "Vencimento" : "Primeiro vencimento"}</span><DateField value={dueDate} onChange={setDueDate} aria-label="Vencimento" /></div>
```

O `<label>` vira `<div>` porque um `<label>` em volta de botão ativa o botão ao clicar no texto. Ao clicar em "Data", o calendário abriria por engano.

- [ ] **Step 2: caixas de marcar**

Acrescentar `import { GlassCheckbox } from "@/components/ui/glass-checkbox";` em `transaction-sheet.tsx`, `bill-form-sheet.tsx` e `import-modal.tsx`.

`bill-form-sheet.tsx`:

```tsx
          <input type="checkbox" checked={!active} onChange={(e) => setActive(!e.target.checked)} className="h-4 w-4 accent-white" />
```

vira:

```tsx
          <GlassCheckbox checked={!active} onChange={(c) => setActive(!c)} />
```

`transaction-sheet.tsx`:

```tsx
            <input type="checkbox" checked={ruleOn} onChange={(e) => setRuleOn(e.target.checked)} className="h-4 w-4 accent-white" />
```

vira:

```tsx
            <GlassCheckbox checked={ruleOn} onChange={setRuleOn} />
```

`import-modal.tsx`, cabeçalho:

```tsx
                      <input
                        type="checkbox"
                        aria-label="Selecionar todas"
                        checked={rows.every((r) => !r.skip)}
                        onChange={(e) => setRows((prev) => prev.map((r) => ({ ...r, skip: !e.target.checked })))}
                        className="h-4 w-4 accent-white"
                      />
```

vira:

```tsx
                      <GlassCheckbox
                        aria-label="Selecionar todas"
                        checked={rows.every((r) => !r.skip)}
                        onChange={(c) => setRows((prev) => prev.map((r) => ({ ...r, skip: !c })))}
                      />
```

`import-modal.tsx`, linha:

```tsx
                        <input
                          type="checkbox"
                          aria-label="Importar esta linha"
                          checked={!row.skip}
                          onChange={(e) => update(row.id, { skip: !e.target.checked })}
                          className="h-4 w-4 accent-white"
                        />
```

vira:

```tsx
                        <GlassCheckbox
                          aria-label="Importar esta linha"
                          checked={!row.skip}
                          onChange={(c) => update(row.id, { skip: !c })}
                        />
```

- [ ] **Step 3: limpar importações**

Se `GLASS_FIELD` ficar sem uso em algum dos arquivos, tirar só ele da importação de `@/components/immersive`. Conferir com `rg "GLASS_FIELD" <arquivo>`.

- [ ] **Step 4: build, varredura e conferência**

1. Rodar `npm run build` e esperar sucesso.
2. Rodar `rg "type=\"(date|checkbox)\"" src/components/finance`. O esperado é nenhum resultado.
3. No navegador (PC e 375px), abrir "Novo lançamento", um lançamento existente, "Novo Próximo" e "Pagar fatura": o calendário abre, troca de mês e escolhe. **Não salvar nada.** Os dados de Finanças do dono são reais.

- [ ] **Step 5: commit**

```bash
git add src/components/finance/transaction-form-sheet.tsx src/components/finance/transaction-sheet.tsx src/components/finance/bill-form-sheet.tsx src/components/finance/pay-invoice-sheet.tsx src/components/finance/import-modal.tsx
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(financas): seletor de data e caixas de marcar de vidro

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: detalhes visuais e topo no celular

**Files:**
- Modify: `src/app/globals.css` (bloco "Scrollbar custom", ~linha 241)
- Modify: `src/components/profile/profile-form.tsx`
- Modify: `src/components/suggestions/suggestions-view.tsx` (~linha 112)
- Modify: `src/components/calendar/calendar-view.tsx` (~linhas 203, 220, 238)
- Modify: `src/components/immersive/hero-action.tsx`
- Modify: `src/components/appearance/background-button.tsx`
- Modify: `src/components/calendar/google-connect-button.tsx`
- Modify: `src/components/calendar/google-import-button.tsx`
- Modify: `src/app/(app)/page.tsx` (~linha 81)
- Modify: `src/components/tasks/tasks-view.tsx` (~linha 197)

- [ ] **Step 1: rolagem fina**

Em `globals.css`, trocar o bloco inteiro de `/* ─── Scrollbar custom` até o `}` de `.dark ::-webkit-scrollbar-thumb:hover` por:

```css
/* ─── Scrollbar custom (Onda 27: vale em todo lugar, inclusive nas janelas) ─── */
html,
* {
  scrollbar-width: thin;
  scrollbar-color: rgba(233, 237, 245, 0.14) transparent;
}
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: rgba(233, 237, 245, 0.14);
  border-radius: 999px;
}
::-webkit-scrollbar-thumb:hover {
  background: rgba(233, 237, 245, 0.22);
}
```

- [ ] **Step 2: Perfil**

Em `profile-form.tsx`:
- trocar `<form action={action} className="max-w-md space-y-5">` por `<form action={action} className="space-y-5">`;
- trocar `className={HERO_SOLID}` do botão Salvar por `className={`${HERO_SOLID} w-full justify-center`}`.

- [ ] **Step 3: área de texto de Sugestões**

Em `suggestions-view.tsx`, na `<textarea id="description" ...>`, trocar `className={GLASS_FIELD}` por `className={`${GLASS_FIELD} resize-none`}`.

- [ ] **Step 4: calendário por largura da célula**

Em `calendar-view.tsx`:
- no `className` do `<button>` da célula do mês (o que começa com `` `min-w-0 min-h-[76px] ``), acrescentar `@container` logo depois de `min-w-0`;
- trocar `className="mt-1 flex flex-wrap items-center gap-1 md:hidden"` por `className="mt-1 flex flex-wrap items-center gap-1 @[88px]:hidden"`;
- trocar `className="mt-1 hidden md:block"` por `className="mt-1 hidden @[88px]:block"`;
- atualizar os dois comentários acima desses spans:
  - "celular: pontinhos" vira `{/* célula estreita: pontinhos coloridos (a grade precisa do espaço para o dia) */}`;
  - "desktop: evento escrito" vira `{/* célula larga: evento escrito. Layout em bloco (não flex) de propósito: item flex com truncate não encolhe sem min-w-0 e estoura a grade. */}`.

- [ ] **Step 5: `HeroAction` só com ícone no celular**

Em `hero-action.tsx`, acrescentar `keepLabel?: boolean` às props (desestruturar com `keepLabel = false`) e trocar a montagem de `cls` e `inner` por:

```tsx
  // celular: ação de vidro com ícone vira botão redondo só com o ícone (o nome fica no aria-label/title)
  const iconOnly = variant === "glass" && Boolean(Icon) && !keepLabel;
  const label = typeof children === "string" ? children : undefined;
  const cls = cn(
    variant === "solid" ? HERO_SOLID : HERO_GLASS,
    iconOnly && "w-10 justify-center px-0 sm:w-auto sm:px-4",
    className
  );
  const inner = (
    <>
      {Icon && <Icon className="h-4 w-4" />}
      {iconOnly ? <span className="hidden sm:inline">{children}</span> : children}
    </>
  );
  const a11y = iconOnly ? { "aria-label": label, title: title ?? label } : { title };
```

Nos três `return` (`<a>`, `<Link>` e `<button>`), trocar `title={title}` por `{...a11y}`.

- [ ] **Step 6: botões de topo que não usam `HeroAction`**

`background-button.tsx`: o `className` do botão passa a ser:

```tsx
      aria-label="Fundo"
      title="Fundo"
      className={cn(
        "inline-flex h-10 w-10 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-0 text-sm font-medium text-white backdrop-blur-md hover:bg-white/20 sm:w-auto sm:px-4",
        className
      )}
```

O texto `Fundo` passa a ser `<span className="hidden sm:inline">Fundo</span>`.

`google-import-button.tsx`:
- acrescentar `cn` (`import { cn } from "@/lib/utils";`);
- o botão ganha `aria-label="Importar do Google" title="Importar do Google"` e `className={cn(HERO_GLASS, "w-10 justify-center px-0 sm:w-auto sm:px-4")}`;
- o texto vira `<span className="hidden sm:inline">Importar do Google</span>`.

`google-connect-button.tsx`, ramo conectado:
- o `<span className="max-w-[160px] truncate ...">` ganha `hidden sm:inline` (fica `className="hidden max-w-[160px] truncate text-white/90 sm:inline"`);
- o `div` passa a `cn(HERO_GLASS, "gap-2 px-3")`.

Ramo desconectado:
- o `<a>` ganha `aria-label="Conectar Google Agenda" title="Conectar Google Agenda"` e `className={cn(HERO_GLASS, "w-10 justify-center px-0 sm:w-auto sm:px-4")}`;
- o texto vira `<span className="hidden sm:inline">Conectar Google Agenda</span>`.

`src/app/(app)/page.tsx`: trocar `<HeroAction href="/calendario" icon={Plus}>Evento</HeroAction>` por `<HeroAction href="/calendario" icon={Plus} keepLabel>Evento</HeroAction>`.

- [ ] **Step 7: aviso de hidratação**

Em `tasks-view.tsx`, trocar `<DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>` por `<DndContext id="tasks-dnd" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>`.

- [ ] **Step 8: build, varredura e conferência**

1. Rodar `npm run build` (sucesso) e `rg "—|–" src` (nenhum resultado novo).
2. No navegador:
   - em 375px, o topo de Tarefas, Calendário, Senhas e Sugestões fica numa linha só, e o Dashboard mantém "+ Evento" escrito;
   - no PC, os botões continuam com texto;
   - nenhuma barra de rolagem cinza larga aparece nas páginas e nas janelas;
   - o Perfil tem campos e botão na largura toda;
   - no calendário, com 800px de largura, os dias mostram bolinhas e não "12:0...";
   - o console de Tarefas não mostra aviso de hidratação, depois de recarregar com F5.

- [ ] **Step 9: commit**

```bash
git add src/app/globals.css src/components/profile/profile-form.tsx src/components/suggestions/suggestions-view.tsx src/components/calendar/calendar-view.tsx src/components/immersive/hero-action.tsx src/components/appearance/background-button.tsx src/components/calendar/google-connect-button.tsx src/components/calendar/google-import-button.tsx "src/app/(app)/page.tsx" src/components/tasks/tasks-view.tsx
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "style: rolagem fina, Perfil, calendário por largura, topo do celular e aviso de hidratação

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7 (controlador): registro

- [ ] **HANDOFF:** acrescentar em `HANDOFF.md`:
  - a data do topo;
  - um bullet da Onda 27 em "Estado atual";
  - a seção nova "3.31 Onda 27", com o que mudou, os arquivos, a correção da gaveta do celular, a ausência de migração e o branch.
- [ ] **Obsidian:** acrescentar em `D:\SegundoCerebro\Projetos\Zênite.md` a entrada do histórico de 08/12/2026.
- [ ] **Commit dos docs.** Merge e push só com o OK do dono.
