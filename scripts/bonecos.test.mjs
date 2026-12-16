// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/bonecos.test.mjs
// Bonecos da Academia (Onda 38): cada exercício da lista base cai na pose da execução real.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pickPose } from "../src/lib/gym/figure/pick.ts";
import { POSES } from "../src/lib/gym/figure/poses.ts";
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
