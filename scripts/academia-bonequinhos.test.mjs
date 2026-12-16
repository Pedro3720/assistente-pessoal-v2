// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/academia-bonequinhos.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickPose } from "../src/lib/gym/figure/pick.ts";
import { renderFigure, figureSvg } from "../src/lib/gym/figure/render.ts";
import { POSES } from "../src/lib/gym/figure/poses.ts";
import { MUSCLE_ORDER } from "../src/lib/gym/constants.ts";

const ex = (name, equipment, primary_muscle, secondary_muscles = []) => ({ name, equipment, primary_muscle, secondary_muscles });

test("postura pelo nome do exercício", () => {
  assert.equal(pickPose(ex("Supino Reto (Barra)", "barbell", "chest")), "press_lying");
  assert.equal(pickPose(ex("Supino Inclinado (Halter)", "dumbbell", "chest")), "press_incline");
  assert.equal(pickPose(ex("Supino Reto (Máquina)", "machine", "chest")), "press_seated");
  assert.equal(pickPose(ex("Crucifixo (Máquina)", "machine", "chest")), "pec_deck");
  assert.equal(pickPose(ex("Remada Baixa (Polia)", "cable", "lats")), "row_seated");
  assert.equal(pickPose(ex("Rosca Scott (Barra W)", "barbell", "biceps")), "curl_preacher");
  assert.equal(pickPose(ex("Agachamento Búlgaro (Halter)", "dumbbell", "quads")), "lunge");
  assert.equal(pickPose(ex("Leg Press 45° (Máquina)", "machine", "quads")), "leg_press");
  assert.equal(pickPose(ex("Panturrilha em Pé (Máquina)", "machine", "calves")), "calf_raise");
  assert.equal(pickPose(ex("Tríceps Testa (Barra W)", "barbell", "triceps")), "skullcrusher");
});

test("sem regra pelo nome, vale o músculo principal", () => {
  assert.equal(pickPose(ex("Movimento Inventado", "other", "glutes")), "hip_thrust");
  assert.equal(pickPose(ex("Outro Qualquer", "other", "lats")), "row_bent");
});

test("músculo principal na cor da região, apoio mais claro", () => {
  const svg = renderFigure(ex("Supino Reto (Barra)", "barbell", "chest", ["triceps"]));
  assert.match(svg, /^<svg viewBox="0 0 64 64"/);
  assert.match(svg, /stroke="#F87171"/); // peito, vermelho
  assert.match(svg, /stroke="#C084FC" stroke-width="[\d.]+" stroke-linecap="butt" stroke-opacity="0.45"/); // tríceps, roxo claro
});

test("toda postura desenha com qualquer aparelho e músculo, sem NaN", () => {
  const eqs = ["barbell", "dumbbell", "machine", "cable", "bodyweight", "kettlebell", "plate", "smith", "other"];
  for (const [id] of Object.entries(POSES)) {
    for (const eq of eqs) {
      for (const m of MUSCLE_ORDER) {
        const svg = renderFigure({ name: `teste ${id}`, equipment: eq, primary_muscle: m, secondary_muscles: [] });
        assert.ok(!svg.includes("NaN"), `${id} ${eq} ${m}`);
      }
    }
  }
});

test("figureSvg guarda o desenho e devolve o mesmo texto", () => {
  const e = ex("Rosca Direta (Barra)", "barbell", "biceps", ["forearms"]);
  assert.equal(figureSvg(e), renderFigure(e));
  assert.equal(figureSvg(e), figureSvg(e));
});
