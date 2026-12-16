# Bonecos com músculos e poses fiéis (Onda 38, etapa 1): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** trocar o pictograma de traço por um boneco articulado com os músculos desenhados (vistas de frente, costas e perfil), com uma pose por execução real nas famílias da etapa 1 e animação na página do exercício.

**Architecture:**
- `body.ts` guarda a arte de cada peça do corpo por vista, em coordenadas locais, com cada músculo num `<path>` marcado.
- `poses.ts` descreve cada pose com vista, quadro inicial e quadro de pico.
- `render.ts` monta as peças por ângulos de articulação, interpolando entre os dois quadros, e pinta os músculos do exercício.
- `pick.ts` escolhe a pose pelo nome.
- `ExerciseAvatar` anima no tamanho grande.

**Tech Stack:** Next.js 16, React 19, TypeScript estrito, SVG em string, testes `node --test` com `scripts/ts-hooks.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-16-academia-bonecos-musculos-design.md`.

## Global Constraints

- **Sem migração e sem mudança de dados:** o desenho vem de `name`, `equipment`, `primary_muscle` e `secondary_muscles`.
- **`ExerciseAvatar` mantém os tamanhos** de 36 px (`sm`), 44 px (`md`) e 112 px (`lg`) e o quadro `viewBox="0 0 64 64"`.
- **Cores:**
  - corpo com preenchimento opaco `#262e3d` e contorno `#9aa3b4` só por fora (duas passadas por cadeia de peças);
  - linhas internas em `rgba(255,255,255,0.42)`, 0,35 unidade;
  - músculo principal em `muscleColor(m)` com opacidade 1;
  - secundários na mesma cor com opacidade 0,45.
- **Animação:**
  - só no `lg` com `animate`;
  - de `start` até `peak` e volta, em cerca de 2,4 s, com pausa curta no pico;
  - com `prefers-reduced-motion: reduce`, fica parada no pico.
- **Listas:** quadro de pico (`t = 1`), parado.
- **Texto visível:** nunca usar `—` nem `–`.
- **Teto de agrupamento:** nenhuma pose das famílias da etapa 1 com mais de 12 exercícios da lista base.

## Arquivos

- **Criar:**
  - `src/lib/gym/figure/body.ts`: arte das peças por vista;
  - `scripts/fixtures/gym-exercicios-base.json`: nome, equipamento e músculos da lista base;
  - `scripts/bonecos.test.mjs`.
- **Reescrever:**
  - `src/lib/gym/figure/poses.ts`: modelo com vista e dois quadros;
  - `src/lib/gym/figure/render.ts`: montagem por peças e parâmetro `t`.
- **Alterar:**
  - `src/lib/gym/figure/pick.ts`: regras da etapa 1;
  - `src/components/gym/chips.tsx`: `animate` no `ExerciseAvatar`;
  - `src/components/gym/exercise-detail.tsx` e `src/components/gym/history/exercise-page-view.tsx`: passar `animate`.
- **Fonte da arte:** a prévia aprovada em `.superpowers/brainstorm/onda38/content/`. Os caminhos SVG das peças saem de lá, iguais.

---

### Task 1: fixture e testes de escolha de pose (vermelhos)

**Files:** Create `scripts/fixtures/gym-exercicios-base.json` e `scripts/bonecos.test.mjs`.

**Interfaces:**
- Produces: o fixture, uma lista de `{ name, equipment, primary_muscle, secondary_muscles }`.

- [ ] **Step 1:** gerar o fixture pela CLI, só leitura, e conferir que tem 431 itens:

```bash
supabase db query --remote --read-only -o json "select name, equipment, primary_muscle, secondary_muscles from gym_exercises where user_id is null order by name" > /tmp/base.json
node -e "const r=JSON.parse(require('fs').readFileSync('/tmp/base.json','utf8')).rows; require('fs').writeFileSync('scripts/fixtures/gym-exercicios-base.json', JSON.stringify(r,null,1)); console.log(r.length)"
```

- [ ] **Step 2:** escrever o teste:

```js
// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/bonecos.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pickPose } from "../src/lib/gym/figure/pick.ts";
import { POSES } from "../src/lib/gym/figure/poses.ts";

const base = JSON.parse(fs.readFileSync(new URL("./fixtures/gym-exercicios-base.json", import.meta.url), "utf8"));
const find = (name) => base.find((e) => e.name === name) ?? assert.fail(`sem ${name} na lista base`);

test("todo exercício da lista base cai numa pose que existe", () => {
  assert.equal(base.length, 431);
  for (const e of base) assert.ok(POSES[pickPose(e)], `${e.name} -> ${pickPose(e)}`);
});

const CASOS = {
  "Rosca Bayesiana (Polia)": "curl_bayesian",
  "Rosca Concentrada (Halter)": "curl_concentration",
  "Elevação Lateral (Halter)": "lateral_raise",
  "Elevação Frontal (Halter)": "front_raise",
  "Pullover (Halter)": "pullover",
  "Leg Press Horizontal (Máquina)": "leg_press_horizontal",
  "Agachamento Sissy (Peso do corpo)": "sissy",
  "Tríceps Tate Press (Halter)": "tate_press",
  "Abdominal Remador (Peso do corpo)": "rower_crunch",
};
for (const [nome, pose] of Object.entries(CASOS)) {
  test(`${nome} usa ${pose}`, () => assert.equal(pickPose(find(nome)), pose));
}

const ETAPA1 = /rosca(?! de punho)|triceps|supino|crucifixo|crossover|flexao(?! nordica| lateral)|svend|remada|puxada|barra fixa|pulldown|pullover|encolhimento|desenvolvimento|push press|elevacao (lateral|frontal)|face pull|agachamento|leg press|afundo|passada|extensora|flexora|terra|stiff|swing|pull through|panturrilha|tibial|abdominal|giro russo|lenhador|pallof|rotacao de tronco|prancha|escalador|roda abdominal|mergulho|paralelas/;
const semAcento = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

test("nenhuma pose da etapa 1 junta mais de 12 exercícios", () => {
  const conta = {};
  for (const e of base) if (ETAPA1.test(semAcento(e.name))) conta[pickPose(e)] = (conta[pickPose(e)] ?? 0) + 1;
  for (const [pose, n] of Object.entries(conta)) assert.ok(n <= 12, `${pose} tem ${n}`);
});
```

- [ ] **Step 3:** rodar o teste. Esperado: os casos-chave e o teto **falham**, porque as poses novas ainda não existem.

```bash
node --import ./scripts/ts-hooks.mjs --test scripts/bonecos.test.mjs
```

- [ ] **Step 4:** commit. `test: casos dos bonecos da etapa 1 (vermelhos)`

### Task 2: arte das peças (`body.ts`)

**Files:** Create `src/lib/gym/figure/body.ts`. Test: acrescentar em `scripts/bonecos.test.mjs`.

**Interfaces:**
- Produces:

```ts
export type View = "front" | "back" | "side";
export type PartId = "head" | "torso" | "upper" | "fore" | "hand" | "thigh" | "shin" | "foot";
export interface MusclePath { m: Muscle; d: string }        // região pintável
export interface PartArt {
  len: number;          // comprimento do pivô de cima ao pivô de baixo, em unidades do quadro 64
  outline: string;      // contorno da peça (path d), eixo apontando para +x, pivô em (0,0)
  lines: string[];      // linhas internas entre músculos (path d)
  muscles: MusclePath[];
}
export const BODY: Record<View, Record<PartId, PartArt>>;
```

- [ ] **Step 1:** teste. Cada vista tem as 8 peças, e os músculos esperados aparecem na vista certa:

```js
import { BODY } from "../src/lib/gym/figure/body.ts";
test("arte: peças e músculos por vista", () => {
  const ids = ["head", "torso", "upper", "fore", "hand", "thigh", "shin", "foot"];
  const tem = (v, m) => ids.some((p) => BODY[v][p].muscles.some((x) => x.m === m));
  for (const v of ["front", "back", "side"]) for (const p of ids) assert.ok(BODY[v][p]?.outline, `${v}.${p}`);
  for (const m of ["chest", "abs", "biceps", "quads", "adductors", "shoulders", "forearms"]) assert.ok(tem("front", m), `front ${m}`);
  for (const m of ["lats", "traps", "lower_back", "triceps", "hamstrings", "glutes", "calves"]) assert.ok(tem("back", m), `back ${m}`);
  for (const m of ["chest", "abs", "biceps", "triceps", "quads", "hamstrings", "glutes", "calves", "abductors"]) assert.ok(tem("side", m), `side ${m}`);
});
```

- [ ] **Step 2:** rodar. Esperado: FAIL, porque o módulo não existe.
- [ ] **Step 3:** criar `body.ts` com os caminhos da prévia aprovada:
  - cada peça no seu sistema local, com o eixo em +x e o pivô em (0,0);
  - as medidas `len` são as da prévia: tronco 17, braço 9,5, antebraço 8,6, coxa 11,5, canela 11, mão 2,6, pé 3,6 e cabeça com raio 4,3.
- [ ] **Step 4:** rodar. Esperado: PASS.
- [ ] **Step 5:** commit. `feat(academia): arte das peças do boneco com músculos`

### Task 3: modelo de pose com vista e dois quadros (`poses.ts`)

**Files:** Rewrite `src/lib/gym/figure/poses.ts`.

**Interfaces:**
- Produces:

```ts
export type Pt = [number, number];
export type Limb = [number, number];
export interface Frame { hip: Pt; torso: number; arm: Limb; armFar?: Limb; leg: Limb; legFar?: Limb; foot?: number; footFar?: number; thighK?: number }
export interface PoseDef { view: View; start: Frame; peak: Frame; flip?: boolean; load: Load; cable?: Pt; scene?: Prim[]; machine?: Prim[]; anchor?: "foot"; bar?: boolean }
export const POSES: Record<PoseId, PoseDef>;
export type PoseId = keyof typeof POSES;
export function lerpFrame(a: Frame, b: Frame, t: number): Frame; // interpola hip, torso e cada ângulo
```

- [ ] **Step 1:** teste de interpolação:

```js
import { lerpFrame } from "../src/lib/gym/figure/poses.ts";
test("lerpFrame fica entre os dois quadros", () => {
  const a = { hip: [30, 34], torso: -90, arm: [90, 90], leg: [90, 90] };
  const b = { hip: [30, 40], torso: -60, arm: [90, -45], leg: [40, 130] };
  const m = lerpFrame(a, b, 0.5);
  assert.deepEqual(m.hip, [30, 37]);
  assert.equal(m.torso, -75);
  assert.deepEqual(m.arm, [90, 22.5]);
  assert.deepEqual(lerpFrame(a, b, 1), { ...b, armFar: b.arm, legFar: b.leg });
});
```

- [ ] **Step 2:** rodar. Esperado: FAIL.
- [ ] **Step 3:** escrever `poses.ts`:
  - todas as poses do catálogo da etapa 1 no spec (nomes iguais aos do spec: `curl`, `curl_hammer`, ..., `ab_wheel`), com `start` e `peak` conforme a execução descrita;
  - as poses da etapa 2 ainda sem pesquisa ficam com `start = peak`, convertidas das atuais com a vista `side`;
  - `lerpFrame` preenche `armFar` e `legFar` com o lado de cá quando faltam.
- [ ] **Step 4:** rodar. Esperado: PASS no teste de interpolação. O teste "todo exercício cai numa pose que existe" continua passando.
- [ ] **Step 5:** commit. `feat(academia): poses com vista e quadros inicial e de pico`

### Task 4: renderizador por peças (`render.ts`)

**Files:** Rewrite `src/lib/gym/figure/render.ts`.

**Interfaces:**
- Consumes: `BODY`, `POSES`, `lerpFrame`, `pickPose`, `muscleColor`.
- Produces:
  - `renderFigure(ex: FigureInput, t?: number): string`, com `t` de 0 (início) a 1 (pico) e padrão 1;
  - `figureSvg(ex: FigureInput): string`, com cache, sempre no pico;
  - `figureRig(ex: FigureInput): (t: number) => string`, que gera quadros para a animação com a pose já escolhida.

- [ ] **Step 1:** testes:

```js
import { renderFigure, figureSvg } from "../src/lib/gym/figure/render.ts";
import { muscleColor } from "../src/lib/gym/constants.ts";
const rosca = { name: "Rosca Direta (Barra)", equipment: "barbell", primary_muscle: "biceps", secondary_muscles: ["forearms"] };
test("SVG pinta o principal cheio e o secundário mais fraco", () => {
  const svg = renderFigure(rosca);
  assert.match(svg, /^<svg viewBox="0 0 64 64"/);
  assert.ok(svg.includes(`fill="${muscleColor("biceps")}"`));
  assert.match(svg, new RegExp(`fill="${muscleColor("forearms")}" fill-opacity="0.45"`));
});
test("quadros diferentes geram desenhos diferentes", () => {
  assert.notEqual(renderFigure(rosca, 0), renderFigure(rosca, 1));
  assert.equal(figureSvg(rosca), renderFigure(rosca, 1));
});
```

- [ ] **Step 2:** rodar. Esperado: FAIL.
- [ ] **Step 3:** reescrever:
  - **Calcular as articulações** a partir do `Frame` interpolado: pescoço, ombro, cotovelo, mão, quadril, joelho, tornozelo e cabeça, com as medidas de `body.ts`.
  - **Montar cada peça** com `<g transform="translate(x y) rotate(ângulo)">`: contorno com o preenchimento do corpo, os músculos do exercício pintados e as linhas internas por cima.
  - **Ordem:**
    - na vista `side`: lado de lá apagado (opacidade 0,45), tronco e cabeça, depois o lado de cá;
    - nas vistas `front` e `back`: pernas, tronco, braços e cabeça.
  - **Na vista `front` e `back`:** os membros esquerdo e direito saem do ombro e do quadril deslocados para cada lado. O lado espelhado usa `scale(1 -1)` na peça.
  - **Reaproveitar** `gear`, cabo da polia, Smith, `scene` e `machine` do renderizador atual.
- [ ] **Step 4:** rodar `npm test`. Esperado: PASS nos testes de render. Os casos-chave da Task 1 ainda falham.
- [ ] **Step 5:** commit. `feat(academia): boneco montado por peças com músculos pintados`

### Task 5: regras da etapa 1 (`pick.ts`)

**Files:** Modify `src/lib/gym/figure/pick.ts`.

- [ ] **Step 1:** acrescentar as regras do catálogo do spec antes das genéricas, na ordem em que aparecem lá. Por exemplo:

```ts
[/rosca bayesiana/, "curl_bayesian"],
[/rosca arrastada/, "curl_drag"],
[/rosca zottman/, "curl_zottman"],
[/rosca concentrada/, "curl_concentration"],
[/rosca spider/, "curl_spider"],
[/rosca scott/, "curl_preacher"],
[/rosca (martelo )?inclinada|rosca inclinada alternada/, "curl_incline"],
[/rosca martelo/, "curl_hammer"],
[/elevacao lateral deitado/, "lateral_raise_lying"],
[/elevacao lateral inclinado/, "lateral_raise_incline"],
[/elevacao lateral/, "lateral_raise"],
[/elevacao frontal/, "front_raise"],
[/leg press horizontal/, "leg_press_horizontal"],
[/leg press vertical/, "leg_press_vertical"],
[/agachamento sissy/, "sissy"],
[/tate press/, "tate_press"],
[/jm press/, "jm_press"],
[/abdominal remador|abdominal canivete/, "rower_crunch"],
[/^pullover/, "pullover"],
[/pulldown/, "straight_arm_pulldown"],
```

As demais famílias seguem a lista do spec, uma regra por pose.
- [ ] **Step 2:** rodar `node --import ./scripts/ts-hooks.mjs --test scripts/bonecos.test.mjs`. Esperado: tudo PASS, com os casos-chave e o teto de 12.
- [ ] **Step 3:** commit. `feat(academia): uma pose por execução nas famílias da etapa 1`

### Task 6: animação na página do exercício

**Files:** Modify `src/components/gym/chips.tsx`, `src/components/gym/exercise-detail.tsx` e `src/components/gym/history/exercise-page-view.tsx`.

- [ ] **Step 1:** `ExerciseAvatar({ exercise, size, animate })`:
  - sem `animate`, fica como hoje (`figureSvg`);
  - com `animate` e `size === "lg"`, um componente cliente `AnimatedFigure` usa `figureRig(exercise)` e troca o SVG a cada quadro com `requestAnimationFrame`:
    - fase `p` de 0 a 1 em 2400 ms;
    - `t = p < 0.45 ? ease(p / 0.45) : p < 0.6 ? 1 : ease(1 - (p - 0.6) / 0.4)`, com `ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2`;
    - pausa quando a aba fica escondida (`document.hidden`);
    - com `matchMedia("(prefers-reduced-motion: reduce)")`, desenha só o pico.
  - O primeiro render (servidor) é o pico, para não dar diferença de hidratação.
- [ ] **Step 2:** passar `animate` nos dois `size="lg"`.
- [ ] **Step 3:** `npx tsc --noEmit` e `npm run build`. Esperado: sem erro.
- [ ] **Step 4:** commit. `feat(academia): boneco animado na página do exercício`

### Task 7: conferência e registro

- [ ] `npm test`, `npm run build` e `rg "—|–" src`.
- [ ] **No app, logado:**
  - biblioteca de exercícios (44 px);
  - rotina e histórico (36 e 44 px);
  - página de um exercício de cada vista, animada: rosca bayesiana, elevação lateral e puxada frontal;
  - celular a 375 px.
- [ ] HANDOFF (3.47, Onda 38 etapa 1), Obsidian `Projetos/Zênite.md` (dd/mm/aaaa) e ledger `.superpowers/sdd/progress.md`.
- [ ] Pedir o OK para mesclar e enviar. A etapa 2 só começa depois da aprovação no app.
