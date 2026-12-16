// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/bonecos.test.mjs
// Bonecos da Academia (Onda 38): cada exercício da lista base cai na pose da execução real.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pickPose } from "../src/lib/gym/figure/pick.ts";
import { POSES, lerpFrame } from "../src/lib/gym/figure/poses.ts";
import { renderFigure, figureSvg, figureSprite } from "../src/lib/gym/figure/render.ts";
import { muscleColor } from "../src/lib/gym/constants.ts";
import { BODY } from "../src/lib/gym/figure/body.ts";

const base = JSON.parse(fs.readFileSync(new URL("./fixtures/gym-exercicios-base.json", import.meta.url), "utf8"));
const find = (name) => base.find((e) => e.name === name) ?? assert.fail(`sem ${name} na lista base`);
const semAcento = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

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

const ETAPA1 =
  /rosca(?! de punho)|triceps|supino|crucifixo|crossover|flexao(?! nordica| lateral)|svend|remada|puxada|barra fixa|pulldown|pullover|encolhimento|desenvolvimento|push press|elevacao (lateral|frontal)|face pull|agachamento|leg press|afundo|passada|extensora|flexora|terra|stiff|swing|pull through|panturrilha|tibial|abdominal|giro russo|lenhador|pallof|rotacao de tronco|prancha|escalador|roda abdominal|mergulho|paralelas/;

test("nenhuma pose da etapa 1 junta mais de 12 exercícios", () => {
  const conta = {};
  for (const e of base) if (ETAPA1.test(semAcento(e.name))) conta[pickPose(e)] = (conta[pickPose(e)] ?? 0) + 1;
  for (const [pose, n] of Object.entries(conta)) assert.ok(n <= 12, `${pose} tem ${n}`);
});

test("arte: peças e músculos por vista", () => {
  const ids = ["head", "torso", "upper", "fore", "hand", "thigh", "shin", "foot"];
  const tem = (v, m) => ids.some((p) => BODY[v][p].muscles.some((x) => x.m === m));
  for (const v of ["front", "back", "side"]) for (const p of ids) assert.ok(BODY[v][p]?.outline, `${v}.${p}`);
  for (const m of ["chest", "abs", "biceps", "quads", "adductors", "shoulders", "forearms"]) assert.ok(tem("front", m), `front ${m}`);
  for (const m of ["lats", "traps", "lower_back", "triceps", "hamstrings", "glutes", "calves"]) assert.ok(tem("back", m), `back ${m}`);
  for (const m of ["chest", "abs", "biceps", "triceps", "quads", "hamstrings", "glutes", "calves", "abductors"]) assert.ok(tem("side", m), `side ${m}`);
  for (const v of ["front", "back", "side"]) for (const p of ids) assert.doesNotMatch(BODY[v][p].outline + BODY[v][p].muscles.map((x) => x.d).join(""), /NaN|undefined/);
});

test("lerpFrame fica entre os dois quadros", () => {
  const a = { hip: [30, 34], torso: -90, arm: [90, 90], leg: [90, 90] };
  const b = { hip: [30, 40], torso: -60, arm: [90, -45], leg: [40, 130] };
  const m = lerpFrame(a, b, 0.5);
  assert.deepEqual(m.hip, [30, 37]);
  assert.equal(m.torso, -75);
  assert.deepEqual(m.arm, [90, 22.5]);
  assert.deepEqual(lerpFrame(a, b, 1), { ...b, armFar: b.arm, legFar: b.leg });
});

const rosca = { name: "Rosca Direta (Barra)", equipment: "barbell", primary_muscle: "biceps", secondary_muscles: ["forearms"] };
test("SVG pinta o principal cheio e o secundário mais fraco", () => {
  const svg = renderFigure(rosca);
  assert.match(svg, /^<svg viewBox="0 0 64 64"/);
  assert.ok(svg.includes(`--zf-biceps:${muscleColor("biceps")}`));
  assert.ok(!svg.includes("--zf-biceps-o"));
  assert.ok(svg.includes(`--zf-forearms:${muscleColor("forearms")};--zf-forearms-o:0.45`));
});
test("quadros diferentes geram desenhos diferentes", () => {
  assert.notEqual(renderFigure(rosca, 0), renderFigure(rosca, 1));
  assert.equal(figureSvg(rosca), renderFigure(rosca, 1));
});
test("nenhum exercício gera SVG quebrado em qualquer quadro", () => {
  for (const e of base) for (const t of [0, 0.5, 1]) assert.doesNotMatch(renderFigure(e, t), /NaN|undefined/, `${e.name} t=${t}`);
});

test("toda peça usada pelos bonecos existe no sprite e o boneco fica leve", () => {
  const sprite = figureSprite();
  const ids = new Set([...sprite.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  for (const e of base) {
    const svg = renderFigure(e, 1);
    for (const [, id] of svg.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(id), `${e.name}: #${id}`);
    assert.ok(svg.length < 8000, `${e.name}: ${svg.length} caracteres`);
  }
  assert.match(sprite, /style="fill:var\(--zf-biceps,none\);fill-opacity:var\(--zf-biceps-o,1\)"/);
});

test("nas listas o quadro enquadra o corpo (menor que 64, quadrado) e a página fica no quadro inteiro", () => {
  const vb = (svg) => svg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
  for (const e of base) {
    const [x, y, w, h] = vb(figureSvg(e, true));
    assert.ok([x, y, w, h].every(Number.isFinite), e.name);
    assert.equal(w, h, `${e.name}: quadrado`);
    assert.ok(w > 12 && w <= 64, `${e.name}: lado ${w}`);
  }
  const rosca = find("Rosca Bayesiana (Polia)");
  assert.deepEqual(vb(figureSvg(rosca)), [0, 0, 64, 64]);
  assert.notEqual(figureSvg(rosca, true), figureSvg(rosca));
  assert.ok(vb(figureSvg(find("Abdominal Supra (Peso do corpo)"), true))[2] < 56, "deitado cresce na lista");
});
