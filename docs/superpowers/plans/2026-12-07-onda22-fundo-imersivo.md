# Onda 22: fundo imersivo no app inteiro e Dashboard novo, plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fundo de foto ou cor sólida escolhido por usuário e salvo no perfil, atrás do app inteiro, com menu e tab bar de vidro e o Dashboard refeito, conforme `docs/superpowers/specs/2026-12-07-onda22-fundo-imersivo-design.md`.

**Architecture:** As preferências moram em `profiles.appearance` (jsonb), validadas por um schema Zod que cai no padrão campo a campo. O layout do app lê o perfil no servidor e entrega a página já com o fundo certo, dentro de um `AppearanceProvider` cliente que guarda a prévia ao vivo, salva com atraso de 500ms e abre o painel rápido. A foto própria vai para o bucket `backgrounds` pelo `uploadImageFile` que já existe; as 6 fotos prontas ficam em `public/backgrounds/`.

**Tech Stack:** Next.js 16 App Router (Server Components leem, Server Actions mutam), React 19, TypeScript strict, Tailwind v4, Zod 3, Supabase com RLS, next-themes, sonner, lucide-react, ImageMagick (só para gerar os WebP).

## Global Constraints

- **Não existe framework de testes neste projeto.** O ciclo de cada task é `npm run build` e `npm run lint`, mais a conferência indicada. Não instale framework de teste.
- **Nunca usar `—` (em dash) nem `–` (en dash) em texto visível ao usuário.** Varredura: `Get-ChildItem src -Recurse -Include *.ts,*.tsx | Select-String "—|–"` (deve sair vazio nos arquivos tocados).
- **Nenhuma dependência nova.**
- **A migração é aplicada pelo Claude pelo conector do Supabase (`apply_migration`), só depois de mostrar o SQL ao dono e receber o "pode" dele.** Se o conector não tiver permissão de escrita, pelo SQL Editor no Chrome logado do dono.
- **A CSP (`next.config.ts`) só libera imagens de `'self'`, `data:`, `blob:` e do Supabase.** Nenhuma imagem pode vir de outro host (por isso as fotos prontas ficam em `public/`).
- O vidro dos cards fora do Dashboard (`.glass` em `globals.css`) **não muda**.
- Um commit por task, com a task verificada antes. Depois de cada task, marcar no ledger `.superpowers/sdd/progress.md`.
- Commits com o autor do repositório: `git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit ...` (o Git deste PC não tem identidade configurada).

## Estado inicial verificado

Conferido no código antes de escrever o plano:

- `getProfile()` (`src/lib/data/profile.ts`) seleciona `id, display_name, phone, avatar_url` e devolve `null` se a consulta falhar. **Se a coluna `appearance` não existir no banco, selecionar ela faz o perfil inteiro virar `null`** (some nome e avatar). Por isso a Task 1 aplica a migração antes de qualquer código ler a coluna.
- `requireUser()` (`src/lib/auth/session.ts`) devolve `{ supabase, user, userId }` e lança sem sessão.
- `uploadImageFile(supabase, bucket, userId, file)` (`src/lib/storage/upload.ts`) aceita JPEG, PNG, WEBP e GIF até 5 MB, aplica limite de envios e devolve a URL pública.
- `resizeImage(file, max, q)` (`src/lib/images.ts`) reduz no navegador e devolve JPEG.
- `ThemeToggle` só é usado em `sidebar.tsx` (linha 94, ao lado da marca) e `more-sheet.tsx` (linha 83, linha "Tema").
- `src/app/layout.tsx` envolve tudo em `<div className="relative z-10">`, sem `transform`, então uma camada `fixed` com `-z-10` dentro dele fica atrás do conteúdo.
- `Modal` (`src/components/ui/modal.tsx`) renderiza por portal, fecha no Esc e no fundo, API `{ onClose, title?, children, size? }`.
- `AppFrame` pinta o painel do desktop com `md:bg-panel`.
- O Dashboard atual (`src/app/(app)/page.tsx`) usa `getDashboardData()`, que já traz `today`, `week`, `finance`, `eventsTodayCount`, `upcoming`, `pendingCount` e `topTasks`.
- ImageMagick está instalado em `C:\Program Files\ImageMagick-7.1.2-Q16-HDRI\magick.exe`.

---

## Estrutura de arquivos

**Criados**

| Arquivo | Responsabilidade |
|---|---|
| `supabase/migrations/20260701000021_appearance.sql` | Coluna `appearance` e bucket `backgrounds` com as regras |
| `src/lib/appearance/schema.ts` | Tipos, listas de fotos e cores, padrões, `parseAppearance`, `appearanceInput` |
| `src/lib/appearance/resolve.ts` | `resolveBackground`, `presetSrc`, `presetThumb`, `colorCss`, `autoPreset` |
| `src/lib/clock.ts` | `spHour`, `formatSPClock`, `formatSPLongDate` (horário de Brasília) |
| `src/lib/storage/background.ts` | `removeStoredBackground` (apaga a foto própria antiga) |
| `src/lib/actions/appearance.ts` | Server Actions `updateAppearance` e `uploadBackground` |
| `src/components/appearance/appearance-provider.tsx` | Contexto: prévia ao vivo, salvar com atraso, envio de foto, abrir o painel |
| `src/components/appearance/background-layer.tsx` | Camada fixa do fundo |
| `src/components/appearance/appearance-picker.tsx` | O seletor (Foto/Cor, fotos, cores, automático, Escurecer, Desfoque) |
| `src/components/appearance/appearance-sheet.tsx` | Painel rápido com o seletor |
| `src/components/appearance/background-button.tsx` | Botão "Fundo" do Dashboard |
| `src/components/dashboard/live-clock.tsx` | Relógio que atualiza sozinho |
| `public/backgrounds/*.webp` | 6 fotos e 6 miniaturas |

**Modificados**

| Arquivo | Mudança |
|---|---|
| `src/types/profile.ts` | Campo `appearance` |
| `src/lib/data/profile.ts` | Seleciona e valida `appearance` |
| `src/app/layout.tsx` | `forcedTheme="dark"` |
| `src/app/(app)/layout.tsx` | Provider e camada de fundo |
| `src/components/ui/app-frame.tsx` | Painel transparente |
| `src/components/layout/sidebar.tsx` | Vidro flutuante e botão "Fundo" no lugar do tema |
| `src/components/layout/bottom-nav.tsx` | Tab bar de vidro flutuante |
| `src/components/layout/more-sheet.tsx` | Linha "Fundo" no lugar de "Tema" |
| `src/app/(app)/perfil/page.tsx` | Seção "Aparência" |
| `src/app/globals.css` | Classe `.imm-glass` |
| `src/app/(app)/page.tsx` | Dashboard novo |
| `docs/design/README.md`, `CLAUDE.md`, `HANDOFF.md` | Direção imersiva e registro da Onda 22 |

**Apagados:** `src/components/theme-toggle.tsx`.

---

### Task 1: Migração `appearance` e bucket `backgrounds`

**Files:**
- Create: `supabase/migrations/20260701000021_appearance.sql`

**Interfaces:**
- Produces: coluna `public.profiles.appearance jsonb not null default '{}'`; bucket público `backgrounds` com escrita só em `{auth.uid()}/...`.

- [ ] **Step 1: Escrever a migração**

```sql
-- ============================================================
-- Assistente Pessoal v2: Migração 0021, fundo imersivo (Onda 22)
-- Preferências de fundo no perfil + Storage da foto própria
-- ============================================================

alter table public.profiles
  add column if not exists appearance jsonb not null default '{}'::jsonb;

-- Storage: bucket público de fundos; escrita, troca e remoção só na pasta {user_id}/
insert into storage.buckets (id, name, public) values ('backgrounds', 'backgrounds', true)
  on conflict (id) do nothing;

drop policy if exists "bg_public_read" on storage.objects;
create policy "bg_public_read" on storage.objects for select
  using (bucket_id = 'backgrounds');

drop policy if exists "bg_own_write" on storage.objects;
create policy "bg_own_write" on storage.objects for insert to authenticated
  with check (bucket_id = 'backgrounds' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "bg_own_update" on storage.objects;
create policy "bg_own_update" on storage.objects for update to authenticated
  using (bucket_id = 'backgrounds' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "bg_own_delete" on storage.objects;
create policy "bg_own_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'backgrounds' and (storage.foldername(name))[1] = auth.uid()::text);

notify pgrst, 'reload schema';
```

- [ ] **Step 2: Mostrar o SQL ao dono e pedir o "pode"**

Mostrar o arquivo inteiro e explicar em uma linha: cria a coluna de preferências no perfil e a pasta das fotos próprias, sem mexer em dado existente. Só seguir com o "pode" escrito do dono.

- [ ] **Step 3: Aplicar pelo conector do Supabase**

Ferramenta `apply_migration` do conector Supabase, `project_id: "qlqewlrzjlbwrybwrimt"`, `name: "appearance"`, `query`: o conteúdo do Step 1. Se a ferramenta recusar por falta de escrita, abrir o SQL Editor do projeto no Chrome do dono, colar e rodar.

- [ ] **Step 4: Conferir no banco**

`execute_sql` com:

```sql
select column_name, data_type, column_default
  from information_schema.columns
 where table_schema = 'public' and table_name = 'profiles' and column_name = 'appearance';
select id, public from storage.buckets where id = 'backgrounds';
select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'bg_%' order by 1;
```

Expected: uma linha `appearance | jsonb | '{}'::jsonb`; `backgrounds | true`; quatro políticas `bg_own_delete`, `bg_own_update`, `bg_own_write`, `bg_public_read`.

- [ ] **Step 5: Commit**

```powershell
git add supabase/migrations/20260701000021_appearance.sql
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(db): coluna appearance no perfil e bucket backgrounds (Onda 22)"
```

---

### Task 2: Regras do fundo e leitura no perfil

**Files:**
- Create: `src/lib/clock.ts`, `src/lib/appearance/schema.ts`, `src/lib/appearance/resolve.ts`
- Modify: `src/types/profile.ts`, `src/lib/data/profile.ts`

**Interfaces:**
- Produces:
  - `type Appearance = { mode: "photo" | "color"; preset: PresetOrCustom; color: string; customUrl: string | null; auto: boolean; dim: number; blur: number }`
  - `type PhotoPreset = "manha" | "lago" | "floresta" | "tarde" | "noite" | "cidade"`, `type PresetOrCustom = PhotoPreset | "custom"`
  - `PHOTO_PRESETS: readonly { key: PhotoPreset; label: string }[]`, `SOLID_COLORS: readonly { hex: string; label: string }[]`
  - `DEFAULT_APPEARANCE: Appearance`, `parseAppearance(raw: unknown): Appearance`, `appearanceInput` (Zod, sem `customUrl`), `type AppearanceInput`
  - `resolveBackground(a: Appearance, hour: number): ResolvedBackground`, `type ResolvedBackground = { kind: "image"; src: string } | { kind: "color"; css: string }`
  - `presetSrc(key: PhotoPreset): string`, `presetThumb(key: PhotoPreset): string`, `colorCss(hex: string): string`, `autoPreset(hour: number): PhotoPreset`
  - `spHour(now?: Date): number`, `formatSPClock(now?: Date): string`, `formatSPLongDate(now?: Date): string`
  - `Profile.appearance: Appearance`

- [ ] **Step 1: `src/lib/clock.ts`**

```ts
// Horário de Brasília para o relógio do Dashboard e o fundo automático.
// Módulo comum (sem "use client"): roda no servidor e no navegador.
const TZ = "America/Sao_Paulo";

export function spHour(now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(now)
  );
}

/** "09:53" */
export function formatSPClock(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
}

/** "Segunda-feira, 7 de dezembro" */
export function formatSPLongDate(now: Date = new Date()): string {
  const s = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
```

- [ ] **Step 2: `src/lib/appearance/schema.ts`**

```ts
import { z } from "zod";

export const PHOTO_PRESETS = [
  { key: "manha", label: "Manhã" },
  { key: "lago", label: "Lago" },
  { key: "floresta", label: "Mata" },
  { key: "tarde", label: "Tarde" },
  { key: "noite", label: "Noite" },
  { key: "cidade", label: "Cidade" },
] as const;

export type PhotoPreset = (typeof PHOTO_PRESETS)[number]["key"];
export type PresetOrCustom = PhotoPreset | "custom";

const PRESET_OR_CUSTOM = ["manha", "lago", "floresta", "tarde", "noite", "cidade", "custom"] as const;

export const SOLID_COLORS = [
  { hex: "#0B0F17", label: "Azul-marinho" },
  { hex: "#2E2E33", label: "Grafite" },
  { hex: "#1E3A5F", label: "Azul" },
  { hex: "#1F4D3A", label: "Verde" },
  { hex: "#5A1F33", label: "Vinho" },
  { hex: "#3B2F7A", label: "Índigo" },
  { hex: "#5A3E26", label: "Café" },
  { hex: "#0F4C5C", label: "Petróleo" },
  { hex: "#4A2A5E", label: "Ameixa" },
  { hex: "#7A2E2E", label: "Terracota" },
  { hex: "#6B4A1F", label: "Bronze" },
] as const;

const HEX = /^#[0-9a-fA-F]{6}$/;

// Só aceitamos foto própria vinda do nosso bucket (a CSP também barraria outro host).
const BG_PREFIX = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/backgrounds/`;

export type Appearance = {
  mode: "photo" | "color";
  preset: PresetOrCustom;
  color: string;
  customUrl: string | null;
  auto: boolean;
  dim: number;
  blur: number;
};

export const DEFAULT_APPEARANCE: Appearance = {
  mode: "photo",
  preset: "lago",
  color: "#0B0F17",
  customUrl: null,
  auto: false,
  dim: 38,
  blur: 0,
};

const D = DEFAULT_APPEARANCE;

// Leitura tolerante: cada campo ausente ou inválido cai no padrão, sem derrubar os outros.
const storedSchema = z.object({
  mode: z.enum(["photo", "color"]).catch(D.mode),
  preset: z.enum(PRESET_OR_CUSTOM).catch(D.preset),
  color: z.string().regex(HEX).catch(D.color),
  customUrl: z
    .string()
    .refine((u) => u.startsWith(BG_PREFIX))
    .nullable()
    .catch(D.customUrl),
  auto: z.boolean().catch(D.auto),
  dim: z.number().int().min(0).max(80).catch(D.dim),
  blur: z.number().int().min(0).max(20).catch(D.blur),
});

export function parseAppearance(raw: unknown): Appearance {
  const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const a = storedSchema.parse(obj);
  if (a.preset === "custom" && !a.customUrl) return { ...a, preset: D.preset };
  return a;
}

// Escrita vinda do navegador: estrita. customUrl nunca vem do cliente (o servidor guarda).
export const appearanceInput = z.object({
  mode: z.enum(["photo", "color"]),
  preset: z.enum(PRESET_OR_CUSTOM),
  color: z.string().regex(HEX),
  auto: z.boolean(),
  dim: z.number().int().min(0).max(80),
  blur: z.number().int().min(0).max(20),
});
export type AppearanceInput = z.infer<typeof appearanceInput>;
```

- [ ] **Step 3: `src/lib/appearance/resolve.ts`**

```ts
import type { Appearance, PhotoPreset } from "./schema";

export type ResolvedBackground = { kind: "image"; src: string } | { kind: "color"; css: string };

export function presetSrc(key: PhotoPreset): string {
  return `/backgrounds/${key}.webp`;
}

export function presetThumb(key: PhotoPreset): string {
  return `/backgrounds/${key}-thumb.webp`;
}

export function colorCss(hex: string): string {
  return `radial-gradient(120% 80% at 20% 0%, ${hex}, color-mix(in srgb, ${hex} 82%, #000))`;
}

/** Automático pela hora (Brasília): antes das 11h manhã, antes das 17h tarde, depois noite. */
export function autoPreset(hour: number): PhotoPreset {
  return hour < 11 ? "manha" : hour < 17 ? "tarde" : "noite";
}

export function resolveBackground(a: Appearance, hour: number): ResolvedBackground {
  if (a.mode === "color") return { kind: "color", css: colorCss(a.color) };
  if (a.auto) return { kind: "image", src: presetSrc(autoPreset(hour)) };
  if (a.preset === "custom") {
    return { kind: "image", src: a.customUrl ?? presetSrc("lago") };
  }
  return { kind: "image", src: presetSrc(a.preset) };
}
```

- [ ] **Step 4: `src/types/profile.ts`**

```ts
import type { Appearance } from "@/lib/appearance/schema";

export interface Profile {
  id: string;
  display_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  appearance: Appearance;
}
```

- [ ] **Step 5: `src/lib/data/profile.ts`, consulta e validação**

Trocar o `select` e o `return` final:

```ts
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, phone, avatar_url, appearance")
    .eq("id", user.id)
    .maybeSingle();
```

```ts
  if (!data) return null;
  return { ...(data as Omit<Profile, "appearance">), appearance: parseAppearance(data.appearance) };
```

E adicionar no topo: `import { parseAppearance } from "@/lib/appearance/schema";`

- [ ] **Step 6: Build e lint**

Run: `npm run build; npm run lint`
Expected: build conclui sem erro de tipo; lint sem erros.

- [ ] **Step 7: Conferir o perfil no banco**

Com o app rodando e logado, abrir `/perfil`: nome e avatar continuam aparecendo (prova de que a consulta com `appearance` funciona). A regra "campo inválido cai no padrão" é conferida na Task 5, gravando pelo `execute_sql` um valor ruim (`update public.profiles set appearance = '{"mode":"color","color":"xyz","dim":200}' where id = '<id do dono>';`) e vendo a página abrir com a cor padrão `#0B0F17` e escurecer 38. Depois restaurar com `appearance = '{}'`.

- [ ] **Step 8: Commit**

```powershell
git add src/lib/clock.ts src/lib/appearance src/types/profile.ts src/lib/data/profile.ts
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(aparencia): schema, resolucao do fundo e leitura no perfil"
```

---

### Task 3: Fotos prontas em `public/backgrounds`

**Files:**
- Create: `public/backgrounds/{manha,lago,floresta,tarde,noite,cidade}.webp` e `-thumb.webp`

**Interfaces:**
- Produces: os 12 arquivos usados por `presetSrc` e `presetThumb`.

- [ ] **Step 1: Pedir permissão para baixar**

Pedir ao dono para baixar 6 fotos do Unsplash (images.unsplash.com, cerca de 1 MB cada) para converter em WebP. Só seguir com o "sim".

- [ ] **Step 2: Baixar para uma pasta temporária e converter**

```powershell
$tmp = Join-Path $env:TEMP "zenite-bg"; New-Item -ItemType Directory -Force $tmp | Out-Null
$out = "public\backgrounds"; New-Item -ItemType Directory -Force $out | Out-Null
$ids = @{ manha="photo-1470071459604-3b5ec3a7fe05"; lago="photo-1501785888041-af3ef285b470"; floresta="photo-1441974231531-c6227db76b6e"; tarde="photo-1500530855697-b586d89ba3ee"; noite="photo-1519681393784-d120267933ba"; cidade="photo-1477959858617-67f85cf4f1df" }
foreach ($k in $ids.Keys) {
  $src = Join-Path $tmp "$k.jpg"
  Invoke-WebRequest "https://images.unsplash.com/$($ids[$k])?fm=jpg&w=2400&q=85" -OutFile $src -UseBasicParsing
  magick $src -resize "2400x>" -quality 76 (Join-Path $out "$k.webp")
  magick $src -resize "320x" -quality 70 (Join-Path $out "$k-thumb.webp")
}
Get-ChildItem $out | Select-Object Name, @{n="KB";e={[int]($_.Length/1KB)}}
```

Expected: 12 arquivos; os grandes entre 150 e 600 KB, as miniaturas abaixo de 30 KB.

- [ ] **Step 3: Conferir visualmente**

Abrir `public/backgrounds/lago.webp` e `noite-thumb.webp` com a ferramenta Read e confirmar que são as paisagens certas.

- [ ] **Step 4: Commit**

```powershell
git add public/backgrounds
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(aparencia): fotos de fundo prontas em WebP (Unsplash)"
```

---

### Task 4: Server Actions do fundo

**Files:**
- Create: `src/lib/storage/background.ts`, `src/lib/actions/appearance.ts`

**Interfaces:**
- Consumes: `requireUser`, `uploadImageFile`, `parseAppearance`, `appearanceInput`, `Appearance` (Task 2).
- Produces:
  - `type AppearanceResult = { ok: true; appearance: Appearance } | { ok: false; error: string }`
  - `updateAppearance(input: unknown): Promise<AppearanceResult>` (o cliente manda um `AppearanceInput`; o servidor valida)
  - `uploadBackground(formData: FormData): Promise<AppearanceResult>` (campo `file`)

- [ ] **Step 1: `src/lib/storage/background.ts`**

```ts
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const MARK = "/storage/v1/object/public/backgrounds/";

/** Apaga do bucket a foto de fundo indicada pela URL pública. Falha em silêncio. */
export async function removeStoredBackground(supabase: SupabaseClient, publicUrl: string): Promise<void> {
  const i = publicUrl.indexOf(MARK);
  if (i < 0) return;
  const path = decodeURIComponent(publicUrl.slice(i + MARK.length));
  const { error } = await supabase.storage.from("backgrounds").remove([path]);
  if (error) console.error("removeStoredBackground falhou:", error.message);
}
```

- [ ] **Step 2: `src/lib/actions/appearance.ts`**

```ts
"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/auth/session";
import { appearanceInput, parseAppearance, type Appearance } from "@/lib/appearance/schema";
import { uploadImageFile } from "@/lib/storage/upload";
import { removeStoredBackground } from "@/lib/storage/background";

export type AppearanceResult = { ok: true; appearance: Appearance } | { ok: false; error: string };

async function readCurrent(supabase: SupabaseClient, userId: string): Promise<Appearance> {
  const { data, error } = await supabase.from("profiles").select("appearance").eq("id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return parseAppearance(data?.appearance);
}

async function save(supabase: SupabaseClient, userId: string, appearance: Appearance) {
  const { error } = await supabase.from("profiles").upsert({ id: userId, appearance });
  if (error) throw new Error(error.message);
}

// Sem revalidatePath: o layout é dinâmico e o provider já mostra o valor novo.
// Revalidar a cada mexida no controle recarregaria a página enquanto o usuário arrasta.
export async function updateAppearance(input: unknown): Promise<AppearanceResult> {
  try {
    const { supabase, userId } = await requireUser();
    const parsed = appearanceInput.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Preferência de fundo inválida." };
    const current = await readCurrent(supabase, userId);
    const next = parseAppearance({ ...parsed.data, customUrl: current.customUrl });
    await save(supabase, userId, next);
    return { ok: true, appearance: next };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Erro ao salvar o fundo." };
  }
}

export async function uploadBackground(formData: FormData): Promise<AppearanceResult> {
  try {
    const { supabase, userId } = await requireUser();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Escolha uma imagem." };
    const current = await readCurrent(supabase, userId);
    const url = await uploadImageFile(supabase, "backgrounds", userId, file);
    const next = parseAppearance({ ...current, mode: "photo", preset: "custom", auto: false, customUrl: url });
    await save(supabase, userId, next);
    if (current.customUrl && current.customUrl !== url) await removeStoredBackground(supabase, current.customUrl);
    return { ok: true, appearance: next };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Não foi possível enviar a foto." };
  }
}
```

- [ ] **Step 3: Build e lint**

Run: `npm run build; npm run lint`
Expected: sem erros.

- [ ] **Step 4: Commit**

```powershell
git add src/lib/storage/background.ts src/lib/actions/appearance.ts
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(aparencia): actions para salvar o fundo e enviar foto propria"
```

---

### Task 5: Provider, camada de fundo, seletor e painel rápido

**Files:**
- Create: `src/components/appearance/appearance-provider.tsx`, `background-layer.tsx`, `appearance-picker.tsx`, `appearance-sheet.tsx`, `background-button.tsx`
- Modify: `src/app/layout.tsx`, `src/app/(app)/layout.tsx`, `src/components/ui/app-frame.tsx`

**Interfaces:**
- Consumes: Tasks 2 e 4.
- Produces:
  - `AppearanceProvider({ initial: Appearance, children })`
  - `useAppearance(): { appearance: Appearance; setAppearance(patch: Partial<AppearanceInput>): void; uploadPhoto(file: File): Promise<void>; uploading: boolean; openSheet(): void }`
  - `BackgroundLayer({ hour: number })`, `AppearancePicker()`, `BackgroundButton({ className?: string })`

- [ ] **Step 1: `appearance-provider.tsx`**

```tsx
"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { toast } from "sonner";
import type { Appearance, AppearanceInput } from "@/lib/appearance/schema";
import { updateAppearance, uploadBackground } from "@/lib/actions/appearance";
import { resizeImage } from "@/lib/images";
import { AppearanceSheet } from "./appearance-sheet";

type Ctx = {
  appearance: Appearance;
  setAppearance: (patch: Partial<AppearanceInput>) => void;
  uploadPhoto: (file: File) => Promise<void>;
  uploading: boolean;
  openSheet: () => void;
};

const AppearanceContext = createContext<Ctx | null>(null);

export function useAppearance(): Ctx {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error("useAppearance fora do AppearanceProvider");
  return ctx;
}

function toInput(a: Appearance): AppearanceInput {
  const { mode, preset, color, auto, dim, blur } = a;
  return { mode, preset, color, auto, dim, blur };
}

export function AppearanceProvider({ initial, children }: { initial: Appearance; children: React.ReactNode }) {
  const [appearance, setPreview] = useState<Appearance>(initial);
  const [uploading, setUploading] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const saved = useRef<Appearance>(initial); // último valor confirmado pelo servidor
  const current = useRef<Appearance>(initial); // prévia mais recente (evita efeito dentro do setState)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((a: Appearance) => {
    current.current = a;
    setPreview(a);
  }, []);

  const setAppearance = useCallback(
    (patch: Partial<AppearanceInput>) => {
      const next = { ...current.current, ...patch };
      show(next);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        const r = await updateAppearance(toInput(next));
        if (r.ok) {
          saved.current = r.appearance;
        } else {
          toast.error("Não foi possível salvar o fundo");
          show(saved.current);
        }
      }, 500);
    },
    [show]
  );

  const uploadPhoto = useCallback(async (file: File) => {
    setUploading(true);
    try {
      const small = await resizeImage(file, 1920, 0.85).catch(() => file);
      const fd = new FormData();
      fd.append("file", small);
      const r = await uploadBackground(fd);
      if (r.ok) {
        saved.current = r.appearance;
        show(r.appearance);
      } else {
        toast.error(r.error);
      }
    } finally {
      setUploading(false);
    }
  }, [show]);

  return (
    <AppearanceContext.Provider
      value={{ appearance, setAppearance, uploadPhoto, uploading, openSheet: () => setSheetOpen(true) }}
    >
      {children}
      {sheetOpen && <AppearanceSheet onClose={() => setSheetOpen(false)} />}
    </AppearanceContext.Provider>
  );
}
```

- [ ] **Step 2: `background-layer.tsx`**

```tsx
"use client";

import Image from "next/image";
import { useState } from "react";
import { presetSrc, resolveBackground } from "@/lib/appearance/resolve";
import { useAppearance } from "./appearance-provider";

/**
 * Fundo fixo atrás do app. Fica dentro do <div relative z-10> do layout raiz,
 * então -z-10 o põe atrás do conteúdo. Cor de base #0B0F17 enquanto a foto carrega.
 * O desfoque é um filter aplicado uma vez aqui; nada é recalculado na rolagem.
 */
export function BackgroundLayer({ hour }: { hour: number }) {
  const { appearance: a } = useAppearance();
  const bg = resolveBackground(a, hour);
  const [broken, setBroken] = useState<string | null>(null);
  const d = a.dim / 100;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0B0F17]">
      {bg.kind === "color" ? (
        <div className="absolute inset-0" style={{ background: bg.css }} />
      ) : (
        <>
          <Image
            key={bg.src}
            src={broken === bg.src ? presetSrc("lago") : bg.src}
            alt=""
            fill
            priority
            sizes="100vw"
            quality={80}
            onError={() => setBroken(bg.src)}
            className="object-cover motion-safe:transition-opacity"
            style={a.blur > 0 ? { filter: `blur(${a.blur}px)`, transform: "scale(1.06)" } : undefined}
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, rgb(0 0 0 / ${d + 0.12}), rgb(0 0 0 / ${d}) 35%, rgb(0 0 0 / ${d + 0.2}))`,
            }}
          />
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 3: `appearance-picker.tsx`**

```tsx
"use client";

import Image from "next/image";
import { useRef } from "react";
import { Check, Loader2, Upload } from "lucide-react";
import { PHOTO_PRESETS, SOLID_COLORS } from "@/lib/appearance/schema";
import { presetThumb } from "@/lib/appearance/resolve";
import { cn } from "@/lib/utils";
import { useAppearance } from "./appearance-provider";

function Slider({
  label,
  value,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-2 text-sm">
      <span className="flex items-center justify-between text-white/80">
        {label}
        <span className="tabular-nums text-white/50">
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-white"
      />
    </label>
  );
}

export function AppearancePicker() {
  const { appearance: a, setAppearance, uploadPhoto, uploading } = useAppearance();
  const fileRef = useRef<HTMLInputElement>(null);
  const customOn = !a.auto && a.preset === "custom";

  return (
    // @container: 4 miniaturas no painel estreito, 7 na seção larga do Perfil.
    <div className="@container space-y-5">
      <div role="radiogroup" aria-label="Tipo de fundo" className="grid grid-cols-2 rounded-xl bg-white/10 p-1 text-sm font-medium">
        {(["photo", "color"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={a.mode === m}
            onClick={() => setAppearance({ mode: m })}
            className={cn(
              "rounded-lg py-2 transition-colors",
              a.mode === m ? "bg-white text-[#0B1220]" : "text-white/70 hover:text-white"
            )}
          >
            {m === "photo" ? "Foto" : "Cor sólida"}
          </button>
        ))}
      </div>

      {a.mode === "photo" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-2 @lg:grid-cols-7">
            {PHOTO_PRESETS.map((p) => {
              const on = !a.auto && a.preset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setAppearance({ preset: p.key, auto: false })}
                  className={cn(
                    "relative aspect-[3/4] overflow-hidden rounded-xl ring-2 transition",
                    on ? "ring-white" : "ring-transparent hover:ring-white/40"
                  )}
                >
                  <Image src={presetThumb(p.key)} alt="" fill sizes="96px" className="object-cover" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1.5 pb-1 pt-4 text-left text-[11px] font-medium text-white">
                    {p.label}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={customOn}
              onClick={() => (a.customUrl ? setAppearance({ preset: "custom", auto: false }) : fileRef.current?.click())}
              className={cn(
                "relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/30 ring-2 transition",
                customOn ? "ring-white" : "ring-transparent hover:ring-white/40"
              )}
            >
              {a.customUrl ? (
                <Image src={a.customUrl} alt="" fill sizes="96px" className="object-cover" />
              ) : (
                <Upload className="h-5 w-5 text-white/70" />
              )}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1.5 pb-1 pt-4 text-left text-[11px] font-medium text-white">
                Sua foto
              </span>
            </button>
          </div>

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-sm text-white hover:bg-white/10 disabled:opacity-60"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {a.customUrl ? "Trocar sua foto" : "Enviar sua foto"}
          </button>

          <label className="flex items-center justify-between text-sm text-white/80">
            Automático pela hora
            <input
              type="checkbox"
              checked={a.auto}
              onChange={(e) => setAppearance({ auto: e.target.checked })}
              className="h-4 w-4 accent-white"
            />
          </label>

          <Slider label="Escurecer a foto" value={a.dim} max={80} unit="%" onChange={(v) => setAppearance({ dim: v })} />
          <Slider label="Desfoque da foto" value={a.blur} max={20} unit="px" onChange={(v) => setAppearance({ blur: v })} />
        </div>
      ) : (
        <div className="grid grid-cols-6 gap-2 @lg:grid-cols-12">
          {SOLID_COLORS.map((c) => {
            const on = a.color.toLowerCase() === c.hex.toLowerCase();
            return (
              <button
                key={c.hex}
                type="button"
                title={c.label}
                aria-label={c.label}
                aria-pressed={on}
                onClick={() => setAppearance({ color: c.hex })}
                className={cn(
                  "flex aspect-square items-center justify-center rounded-full ring-2 transition",
                  on ? "ring-white" : "ring-white/15 hover:ring-white/40"
                )}
                style={{ background: c.hex }}
              >
                {on && <Check className="h-4 w-4 text-white" />}
              </button>
            );
          })}
          <label
            title="Outra cor"
            className="relative flex aspect-square cursor-pointer items-center justify-center rounded-full ring-2 ring-white/15 hover:ring-white/40"
            style={{ background: "conic-gradient(#f43f5e, #f59e0b, #22c55e, #3b82f6, #a855f7, #f43f5e)" }}
          >
            <input
              type="color"
              value={a.color}
              onChange={(e) => setAppearance({ color: e.target.value })}
              className="absolute inset-0 cursor-pointer opacity-0"
              aria-label="Outra cor"
            />
          </label>
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) await uploadPhoto(f);
        }}
      />
    </div>
  );
}
```

- [ ] **Step 4: `appearance-sheet.tsx` e `background-button.tsx`**

```tsx
"use client";

import { Modal } from "@/components/ui/modal";
import { AppearancePicker } from "./appearance-picker";

export function AppearanceSheet({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Fundo" onClose={onClose}>
      <AppearancePicker />
    </Modal>
  );
}
```

```tsx
"use client";

import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppearance } from "./appearance-provider";

export function BackgroundButton({ className }: { className?: string }) {
  const { openSheet } = useAppearance();
  return (
    <button
      type="button"
      onClick={openSheet}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-sm font-medium text-white backdrop-blur-md hover:bg-white/20",
        className
      )}
    >
      <ImageIcon className="h-4 w-4" />
      Fundo
    </button>
  );
}
```

- [ ] **Step 5: Tema travado no escuro, em `src/app/layout.tsx`**

```tsx
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          forcedTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
```

- [ ] **Step 6: Provider e camada em `src/app/(app)/layout.tsx`**

Imports novos:

```tsx
import { AppearanceProvider } from "@/components/appearance/appearance-provider";
import { BackgroundLayer } from "@/components/appearance/background-layer";
import { DEFAULT_APPEARANCE } from "@/lib/appearance/schema";
import { spHour } from "@/lib/clock";
```

O `return` passa a ser:

```tsx
  return (
    <AppearanceProvider initial={profile?.appearance ?? DEFAULT_APPEARANCE}>
      <BackgroundLayer hour={spHour()} />
      <div className="flex min-h-screen md:h-screen md:overflow-hidden">
        {/* ...Sidebar, main e BottomNav exatamente como estavam... */}
      </div>
    </AppearanceProvider>
  );
```

- [ ] **Step 7: Painel transparente em `src/components/ui/app-frame.tsx`**

```tsx
    <div className="md:h-screen md:p-3">
      <div
        className={cn(
          "flex min-h-0 flex-col md:h-full md:overflow-hidden md:rounded-xl",
          className
        )}
      >
```

(sai `md:pl-0` e `md:bg-panel`; o resto igual.)

- [ ] **Step 8: Build e lint**

Run: `npm run build; npm run lint`
Expected: sem erros. Se o build reclamar de `ThemeToggle` ainda importado, é esperado só na Task 6; aqui ele continua existindo e compila.

- [ ] **Step 9: Conferir no navegador**

`npm run dev` pela configuração `zenite` do `.claude/launch.json`, logar e abrir `/`: a foto "Lago" aparece atrás de tudo, sem flash branco ao recarregar. Abrir `/perfil` e `/financas`: a foto continua atrás.

Teste do valor inválido: gravar pelo `execute_sql` `update public.profiles set appearance = '{"mode":"color","color":"xyz","dim":200}' where id = '<id do dono>';`, recarregar e ver o fundo em cor `#0B0F17` sem quebrar a página. Restaurar com `update public.profiles set appearance = '{}' where id = '<id do dono>';`.

- [ ] **Step 10: Commit**

```powershell
git add src/components/appearance src/app/layout.tsx "src/app/(app)/layout.tsx" src/components/ui/app-frame.tsx
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(aparencia): fundo imersivo no layout, seletor e painel rapido"
```

---

### Task 6: Menu, tab bar e "Mais" de vidro, botão "Fundo" e seção no Perfil

**Files:**
- Modify: `src/components/layout/sidebar.tsx`, `src/components/layout/bottom-nav.tsx`, `src/components/layout/more-sheet.tsx`, `src/app/(app)/perfil/page.tsx`
- Delete: `src/components/theme-toggle.tsx`

**Interfaces:**
- Consumes: `useAppearance().openSheet`, `AppearancePicker` (Task 5).

- [ ] **Step 1: `sidebar.tsx`**

Trocar o import `import { ThemeToggle } from "@/components/theme-toggle";` por:

```tsx
import { ImageIcon } from "lucide-react";
import { useAppearance } from "@/components/appearance/appearance-provider";
```

Dentro do componente, depois de `const pathname = usePathname();`:

```tsx
  const { openSheet } = useAppearance();
```

O `className` do `<aside>` passa a ser:

```tsx
      className={cn(
        "hidden w-56 flex-col rounded-[26px] border border-white/18 bg-[rgb(12_16_26/0.42)] backdrop-blur-[26px] backdrop-saturate-150 transition-all duration-300 ease-in-out",
        "md:sticky md:top-3 md:my-3 md:ml-3 md:flex md:h-[calc(100vh-1.5rem)]",
        collapsed && "md:w-16"
      )}
```

O bloco `<span className={hideLabel}><ThemeToggle /></span>` vira:

```tsx
        <button
          type="button"
          onClick={openSheet}
          aria-label="Fundo"
          title="Fundo"
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white",
            hideLabel
          )}
        >
          <ImageIcon className="h-4 w-4" />
        </button>
```

Nos links do menu, as classes de estado passam a ser:

```tsx
                isActive
                  ? "bg-white/18 font-medium text-white"
                  : "font-normal text-white/70 hover:bg-white/10 hover:text-white"
```

e o ícone:

```tsx
                className={cn("h-4 w-4 shrink-0 transition-colors", isActive ? "text-white" : "text-white/70")}
```

No rodapé, trocar `border-sidebar-border` por `border-white/12` e, nos botões "Recolher" e "Sair" e no link do perfil, `hover:bg-sidebar-accent` por `hover:bg-white/10`.

- [ ] **Step 2: `bottom-nav.tsx`**

O `<nav>` vira:

```tsx
      <nav
        aria-label="Navegação principal"
        data-testid="bottom-nav"
        className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-40 rounded-[32px] border border-white/18 bg-[rgb(12_16_26/0.5)] backdrop-blur-[24px] backdrop-saturate-150 md:hidden"
      >
```

No `Tab` e no botão "Mais", a cor de estado passa a ser `active ? "text-white" : "text-white/60"` (e `moreActive ? "text-white" : "text-white/60"`). O botão central perde a elevação: `className="shrink-0"` no `Pressable` e `h-12 w-12` no botão (sem `-mt-6`).

- [ ] **Step 3: `more-sheet.tsx`**

Trocar o import do `ThemeToggle` por `import { useAppearance } from "@/components/appearance/appearance-provider";` e adicionar `ImageIcon` ao import do lucide. Dentro do componente: `const { openSheet } = useAppearance();`. O bloco "Tema" vira:

```tsx
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              openSheet();
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium hover:bg-accent"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ImageIcon className="h-4 w-4" />
            </span>
            Fundo
          </button>
```

- [ ] **Step 4: Apagar o `ThemeToggle`**

```powershell
Get-ChildItem src -Recurse -Include *.ts,*.tsx | Select-String "ThemeToggle|theme-toggle"
```

Expected: nada. Então `git rm src/components/theme-toggle.tsx`.

- [ ] **Step 5: Seção "Aparência" no Perfil (`src/app/(app)/perfil/page.tsx`)**

Import: `import { AppearancePicker } from "@/components/appearance/appearance-picker";`. Logo depois do `<Reveal>` do `ProfileForm`:

```tsx
      <Reveal>
        <div className="glass rounded-2xl border border-border p-6">
          <h2 className="font-semibold">Aparência</h2>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">
            Escolha a foto ou a cor de fundo do app. Vale para todos os seus aparelhos.
          </p>
          <AppearancePicker />
        </div>
      </Reveal>
```

- [ ] **Step 6: Build, lint e varredura de travessão**

Run: `npm run build; npm run lint; Get-ChildItem src -Recurse -Include *.ts,*.tsx | Select-String "—|–"`
Expected: build e lint sem erros; a varredura não mostra nenhum arquivo tocado nesta onda.

- [ ] **Step 7: Conferir no navegador**

Desktop: menu de vidro flutuante, botão de imagem ao lado da marca abre o painel "Fundo", trocar a foto muda o fundo na hora. 375x812: tab bar flutuante, "Mais" mostra "Fundo" e abre o painel. `/perfil` mostra a seção "Aparência".

- [ ] **Step 8: Commit**

```powershell
git add -A src/components/layout src/components/theme-toggle.tsx "src/app/(app)/perfil/page.tsx"
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(aparencia): menu e tab bar de vidro, atalho Fundo e secao Aparencia"
```

---

### Task 7: Dashboard novo

**Files:**
- Create: `src/components/dashboard/live-clock.tsx`
- Modify: `src/app/globals.css` (depois do bloco `.glass`, linha 188), `src/app/(app)/page.tsx`

**Interfaces:**
- Consumes: `getDashboardData()` (inalterado), `formatSPClock`, `formatSPLongDate`, `spHour` (Task 2), `BackgroundButton` (Task 5).

- [ ] **Step 1: `.imm-glass` em `globals.css`**

Logo depois do fechamento do bloco `.glass { ... }`:

```css
  /* Onda 22: vidro do Dashboard imersivo (mais escuro e mais desfocado que o .glass). */
  .imm-glass {
    background: rgb(12 16 26 / 0.5);
    backdrop-filter: blur(24px) saturate(150%);
    -webkit-backdrop-filter: blur(24px) saturate(150%);
    border: 1px solid rgb(255 255 255 / 0.14);
  }
```

- [ ] **Step 2: `src/components/dashboard/live-clock.tsx`**

```tsx
"use client";

import { useEffect, useState } from "react";
import { formatSPClock } from "@/lib/clock";

export function LiveClock({ initial, className }: { initial: string; className?: string }) {
  const [time, setTime] = useState(initial);
  useEffect(() => {
    const tick = () => setTime(formatSPClock());
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);
  return (
    <time suppressHydrationWarning className={className}>
      {time}
    </time>
  );
}
```

- [ ] **Step 3: Reescrever `src/app/(app)/page.tsx`**

```tsx
import { Link } from "next-view-transitions";
import {
  Wallet, Calendar, ListChecks, CreditCard, ArrowRight, Plus, TrendingUp, TrendingDown,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getDashboardData, type DashboardData } from "@/lib/data/dashboard";
import { getProfile } from "@/lib/data/profile";
import { formatDateBR, formatTimeBR } from "@/lib/dates";
import { formatSPClock, formatSPLongDate, spHour } from "@/lib/clock";
import { PRIORITY_META } from "@/lib/tasks/constants";
import { Reveal } from "@/components/effects/reveal";
import { AnimatedNumber } from "@/components/effects/animated-number";
import { Pressable } from "@/components/effects/pressable";
import { EmptyState } from "@/components/effects/empty-state";
import { LiveClock } from "@/components/dashboard/live-clock";
import { BackgroundButton } from "@/components/appearance/background-button";

const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function weekdayOf(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

function nextDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

const TITLE = "text-base font-bold tracking-tight text-white";

export default async function Dashboard() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const profile = await getProfile();
  const displayName = profile?.display_name || user?.email?.split("@")[0] || "";

  let data: DashboardData;
  try {
    data = await getDashboardData();
  } catch (e) {
    return <DashboardError message={e instanceof Error ? e.message : "Erro desconhecido"} />;
  }

  const now = new Date();
  const h = spHour(now);
  const greeting = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const tomorrow = nextDay(data.today);
  const dayLabel = (date: string) =>
    date === data.today ? "Hoje" : date === tomorrow ? "Amanhã" : formatDateBR(date);

  const { income, expense, balance, invoices } = data.finance;
  const totalMov = income + expense;
  const incPct = totalMov > 0 ? (income / totalMov) * 100 : 0;
  const expPct = totalMov > 0 ? (expense / totalMov) * 100 : 0;
  const spent = income > 0 ? Math.min(expense / income, 1) : 0;
  const R = 34;
  const C = 2 * Math.PI * R;

  const stats = [
    { label: "Saldo do mês", value: balance, currency: true, href: "/financas", icon: Wallet, tone: balance < 0 ? "text-negative" : "text-white" },
    { label: "Eventos hoje", value: data.eventsTodayCount, currency: false, href: "/calendario", icon: Calendar, tone: "text-white" },
    { label: "Tarefas pendentes", value: data.pendingCount, currency: false, href: "/tarefas", icon: ListChecks, tone: "text-white" },
    { label: "Faturas abertas", value: invoices, currency: true, href: "/financas", icon: CreditCard, tone: "text-amber-300" },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5 text-white md:space-y-6">
      <h1 className="sr-only">Seu painel</h1>

      {/* topo: data, relógio e saudação, como tela de bloqueio */}
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-4 [text-shadow:0_2px_18px_rgb(0_0_0/0.35)]">
          <div>
            <p className="text-sm font-medium text-white/85 md:text-base">{formatSPLongDate(now)}</p>
            <LiveClock
              initial={formatSPClock(now)}
              className="block text-7xl font-bold leading-none tracking-tighter md:text-[88px]"
            />
            <p className="mt-2 text-lg font-medium text-white/90 md:text-xl">
              {greeting}, {displayName}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 [text-shadow:none]">
            <Link href="/calendario" className="inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-sm font-medium backdrop-blur-md hover:bg-white/20">
              <Plus className="h-4 w-4" /> Evento
            </Link>
            <Link href="/tarefas" className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-[#0B1220] hover:bg-white/90">
              <Plus className="h-4 w-4" /> Nova tarefa
            </Link>
            <BackgroundButton />
          </div>
        </div>
      </Reveal>

      {/* semana */}
      <Reveal>
        <div className="imm-glass rounded-3xl px-3 py-3">
          <div className="grid grid-cols-7 gap-1">
            {data.week.map((d) => (
              <Link
                key={d.date}
                href="/calendario"
                className="flex flex-col items-center gap-1.5 rounded-2xl py-2 text-center transition-colors hover:bg-white/10"
              >
                <span className="text-[10px] font-semibold uppercase tracking-wide text-white/60">{weekdayOf(d.date)}</span>
                <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${d.isToday ? "bg-white text-[#0B1220]" : "text-white"}`}>
                  {d.day}
                </span>
                <span className={`h-1.5 w-1.5 rounded-full ${d.hasEvents ? "bg-white/80" : "bg-transparent"}`} />
              </Link>
            ))}
          </div>
        </div>
      </Reveal>

      {/* indicadores, só valores */}
      <Reveal stagger y={0} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Pressable key={s.label} hoverScale={1}>
              <Link href={s.href} className="imm-glass flex h-full flex-col gap-4 rounded-3xl p-4 md:p-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/12">
                  <Icon className="h-4 w-4 text-white" strokeWidth={1.8} />
                </span>
                <div>
                  <AnimatedNumber
                    value={s.value}
                    currency={s.currency}
                    className={`block text-xl font-semibold leading-none tracking-tight md:text-2xl ${s.tone}`}
                  />
                  <p className="mt-1.5 text-xs text-white/65">{s.label}</p>
                </div>
              </Link>
            </Pressable>
          );
        })}
      </Reveal>

      <Reveal stagger className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* próximos eventos */}
        <div className="imm-glass overflow-hidden rounded-3xl lg:col-span-3">
          <div className="flex items-center justify-between px-5 pb-2 pt-5">
            <h2 className={TITLE} style={{ fontFamily: "var(--font-display)" }}>Próximos eventos</h2>
            <Link href="/calendario" className="flex items-center gap-1 text-xs text-white/60 hover:text-white">
              Ver todos <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-1 px-3 pb-3">
            {data.upcoming.length === 0 ? (
              <EmptyState lottie="/lottie/empty-events.lottie" className="px-6 py-10">
                <p className="text-center text-sm text-white/70">Nenhum evento próximo.</p>
              </EmptyState>
            ) : (
              data.upcoming.map((o) => (
                <div key={o.key} className="flex items-center gap-3 rounded-2xl px-2 py-2.5 hover:bg-white/8">
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-white/12 leading-none">
                    <span className="text-[9px] font-semibold uppercase text-white/60">{weekdayOf(o.date)}</span>
                    <span className="mt-0.5 text-base font-bold">{Number(o.date.split("-")[2])}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{o.event.title}</p>
                    <p className="mt-0.5 text-xs text-white/60">{dayLabel(o.date)} · {o.time}</p>
                  </div>
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: o.event.color }} />
                </div>
              ))
            )}
          </div>
        </div>

        {/* finanças do mês */}
        <div className="imm-glass flex flex-col rounded-3xl p-5 lg:col-span-2">
          <h2 className={TITLE} style={{ fontFamily: "var(--font-display)" }}>Finanças do mês</h2>
          <div className="mt-4 flex items-center gap-4">
            <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0 -rotate-90" aria-hidden>
              <circle cx="40" cy="40" r={R} fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="8" />
              <circle
                cx="40" cy="40" r={R} fill="none" stroke="var(--negative)" strokeWidth="8" strokeLinecap="round"
                strokeDasharray={C} strokeDashoffset={C * (1 - spent)}
              />
            </svg>
            <div>
              <p className="text-2xl font-bold leading-none">{Math.round(spent * 100)}%</p>
              <p className="mt-1 text-xs text-white/65">da receita já gasta</p>
            </div>
          </div>
          <div className="mt-5 space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-white/70"><TrendingUp className="h-3.5 w-3.5 text-positive" /> Receitas</span>
                <AnimatedNumber value={income} currency className="font-medium" />
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                <div className="bar-grow h-1.5 rounded-full bg-positive" style={{ width: `${incPct}%` }} />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-white/70"><TrendingDown className="h-3.5 w-3.5 text-negative" /> Despesas</span>
                <AnimatedNumber value={expense} currency className="font-medium" />
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                <div className="bar-grow h-1.5 rounded-full bg-negative" style={{ width: `${expPct}%` }} />
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-white/12 pt-3">
              <span className="text-xs text-white/65">Saldo do mês</span>
              <AnimatedNumber value={balance} currency className={`text-sm font-bold ${balance < 0 ? "text-negative" : "text-positive"}`} />
            </div>
          </div>
        </div>
      </Reveal>

      {/* tarefas */}
      <Reveal>
        <div className="imm-glass overflow-hidden rounded-3xl">
          <div className="flex items-center justify-between px-5 pb-2 pt-5">
            <h2 className={TITLE} style={{ fontFamily: "var(--font-display)" }}>Tarefas de hoje</h2>
            <Link href="/tarefas" className="flex items-center gap-1 text-xs text-white/60 hover:text-white">
              Ver todas <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-1 px-3 pb-3">
            {data.topTasks.length === 0 ? (
              <EmptyState lottie="/lottie/empty-tasks.lottie" className="px-6 py-10">
                <p className="text-center text-sm text-white/70">Nada pendente por aqui.</p>
              </EmptyState>
            ) : (
              data.topTasks.map((t) => {
                const overdue = t.due_on && t.due_on < data.today;
                return (
                  <Link key={t.id} href="/tarefas" className="flex items-center gap-3 rounded-2xl px-2 py-2.5 hover:bg-white/8">
                    <span className="h-5 w-5 shrink-0 rounded-full border-2" style={{ borderColor: PRIORITY_META[t.priority].dot }} />
                    <p className="min-w-0 flex-1 truncate text-sm font-medium">{t.title}</p>
                    {t.category && (
                      <span
                        className="hidden shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium sm:flex"
                        style={{ backgroundColor: `${t.category.color}33`, color: t.category.color }}
                      >
                        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: t.category.color }} />
                        {t.category.name}
                      </span>
                    )}
                    {t.due_on && (
                      <span className={`shrink-0 text-xs ${overdue ? "font-medium text-negative" : "text-white/60"}`}>
                        {formatDateBR(t.due_on)}
                        {t.due_time ? ` · ${formatTimeBR(t.due_time)}` : ""}
                      </span>
                    )}
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </Reveal>
    </div>
  );
}

function DashboardError({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-3xl text-white">
      <h1 className="text-3xl md:text-4xl font-extrabold leading-none tracking-tighter" style={{ fontFamily: "var(--font-display)" }}>
        Seu painel
      </h1>
      <div className="imm-glass mt-6 rounded-3xl p-6 text-sm">
        <p className="font-semibold">Não foi possível montar o painel.</p>
        <p className="mt-1 font-mono text-xs opacity-80">{message}</p>
        <p className="mt-3 text-white/80">
          O painel lê as tabelas de Finanças, Calendário e Tarefas. Verifique se as três migrações
          já foram rodadas no SQL Editor do Supabase.
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Build, lint e varredura**

Run: `npm run build; npm run lint; Get-ChildItem src -Recurse -Include *.ts,*.tsx | Select-String "—|–"`
Expected: sem erros; nenhum travessão nos arquivos desta onda.

- [ ] **Step 5: Conferir no navegador**

PC e 375x812: data e relógio corretos em Brasília, saudação com o nome, semana com hoje em branco, 4 indicadores sem gráfico, os três cards legíveis sobre as 6 fotos e sobre uma cor clara (Bronze) e uma escura (Azul-marinho), botão "Fundo" abrindo o painel.

- [ ] **Step 6: Commit**

```powershell
git add src/app/globals.css src/components/dashboard/live-clock.tsx "src/app/(app)/page.tsx"
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "feat(dashboard): Dashboard imersivo com relogio, semana e cards de vidro"
```

---

### Task 8: Documentação e conferência final

**Files:**
- Modify: `docs/design/README.md`, `CLAUDE.md`, `HANDOFF.md`

- [ ] **Step 1: `docs/design/README.md`**

Inserir logo depois do título principal:

```markdown
> **Direção vigente desde 07/12/2026 (Onda 22): imersiva.** O app tem um fundo de foto ou de cor sólida
> escolhido pelo usuário (Perfil > Aparência ou botão "Fundo"), sempre no tema escuro, com menu e tab bar
> de vidro flutuante e o Dashboard em estilo tela de bloqueio do iPhone. Isso **substitui** a regra
> "sem fundo chamativo" deste guia. O resto do guia (tipografia, cores de dado, espaçamento) continua valendo.
> Spec: `docs/superpowers/specs/2026-12-07-onda22-fundo-imersivo-design.md`.
```

- [ ] **Step 2: `CLAUDE.md`, seção de front end**

Trocar o item que começa com "**Estilo-alvo para as próximas mudanças visuais: `docs/design/README.md`**" por:

```markdown
- **Estilo-alvo para as próximas mudanças visuais: direção imersiva da Onda 22**
  (`docs/superpowers/specs/2026-12-07-onda22-fundo-imersivo-design.md`): fundo de foto ou cor escolhido
  pelo usuário, tema sempre escuro, menu e tab bar de vidro. O guia `docs/design/README.md` ("Smoked Navy
  Glass") continua valendo no que não conflita; a regra "sem fundo chamativo" foi substituída. Referência
  visual: protótipo em `D:\Projetos\Zenite\testes-design\imersivo\dashboard.html`.
```

- [ ] **Step 3: `HANDOFF.md`**

Atualizar a data do topo para `2026-12-07`. Na seção 2 ("Estado atual"), acrescentar:

```markdown
- **Onda 22 (2026-12-07): COMPLETA na `main`, sem push**: fundo imersivo (foto ou cor) no app inteiro,
  menu e tab bar de vidro, Dashboard novo, seção "Aparência" no Perfil. Migração `20260701000021_appearance.sql`
  **já aplicada** no Supabase (pelo conector). Tema claro removido.
```

E uma seção nova depois da 3.24:

```markdown
### 3.25 Onda 22: fundo imersivo e Dashboard novo
- Spec `docs/superpowers/specs/2026-12-07-onda22-fundo-imersivo-design.md`, plano em `docs/superpowers/plans/2026-12-07-onda22-fundo-imersivo.md`.
- Preferências em `profiles.appearance` (jsonb, validado por `src/lib/appearance/schema.ts`, padrão foto "Lago").
- Foto própria no bucket `backgrounds` (`{user_id}/...`, a anterior é apagada ao trocar).
- Fotos prontas em `public/backgrounds/` (Unsplash, WebP); a CSP não libera outros hosts de imagem.
- `AppearanceProvider` no layout do app: prévia ao vivo e salvamento 500ms depois da última mexida.
- `ThemeToggle` removido; `forcedTheme="dark"` no layout raiz.
- Outras telas mantêm o `.glass` atual sobre o fundo; redesenho delas fica para uma próxima onda.
```

- [ ] **Step 4: Conferência final (roteiro do spec, seção 7)**

Com `npm run dev` e logado, no PC e em 375x812:
1. Trocar as 6 fotos, a cor (lista e seletor livre), o automático, Escurecer e Desfoque.
2. Enviar uma foto própria; trocar por outra e conferir no Storage (`execute_sql`: `select name from storage.objects where bucket_id = 'backgrounds';`) que só sobrou uma.
3. Recarregar e ver o fundo mantido, sem flash.
4. Abrir em outra aba e ver o mesmo fundo.
5. Passar por Calendário, Finanças, Tarefas, Senhas, Sugestões e Perfil.
6. Rodar `npm run build` uma última vez.

- [ ] **Step 5: Commit**

```powershell
git add docs/design/README.md CLAUDE.md HANDOFF.md
git -c user.name="pedro_vviana" -c user.email="pedrovvp12@gmail.com" commit -m "docs: registra a Onda 22 no HANDOFF, CLAUDE.md e guia de design"
```
