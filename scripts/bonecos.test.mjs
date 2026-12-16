// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/bonecos.test.mjs
// Bonecos da Academia (Onda 38): cada exercício da lista base cai na pose da execução real.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pickPose } from "../src/lib/gym/figure/pick.ts";
import { POSES } from "../src/lib/gym/figure/poses.ts";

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
