// Gera a galeria de conferência dos bonequinhos com todos os exercícios da lista base.
// node --import ./scripts/ts-hooks.mjs scripts/academia/galeria-bonequinhos.mjs <exercicios.json> <saida.html>
// exercicios.json: [{ name, equipment, primary_muscle, secondary_muscles }]
import fs from "node:fs";
import { figureSprite, renderFigure } from "../../src/lib/gym/figure/render.ts";
import { pickPose } from "../../src/lib/gym/figure/pick.ts";
import { MUSCLE_LABEL, MUSCLE_ORDER } from "../../src/lib/gym/constants.ts";

const [, , input, output] = process.argv;
const list = JSON.parse(fs.readFileSync(input, "utf8"));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
let html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Bonequinhos da Academia</title><style>
body{margin:0;font-family:system-ui,sans-serif;color:#fff;background:#0b1220 linear-gradient(160deg,#1b2a20,#0b1220 60%);min-height:100vh;padding:24px}
h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:28px 0 10px;color:rgba(255,255,255,.8)}p{color:rgba(255,255,255,.6);font-size:13px;margin:0 0 8px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.card{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:10px;display:flex;gap:8px;align-items:center}
.card svg{width:52px;height:52px;flex:none;background:rgba(255,255,255,.06);border-radius:12px}
.n{font-size:11.5px;line-height:1.25}.p{font-size:10px;color:rgba(255,255,255,.45);margin-top:2px}
.big{display:flex;gap:16px;flex-wrap:wrap;margin:12px 0}.big svg{width:120px;height:120px;background:rgba(255,255,255,.06);border-radius:20px}
</style></head><body>${figureSprite()}<h1>Bonequinhos da Academia</h1><p>${list.length} exercícios. Músculo principal pintado; músculos de apoio mais claros.</p>`;
const sample = ["Supino Reto (Barra)", "Remada Curvada (Barra)", "Agachamento Livre (Barra)", "Rosca Direta (Barra)", "Desenvolvimento (Halter)", "Cadeira Extensora (Máquina)"];
html += `<div class="big">${sample.map((n) => list.find((e) => e.name === n)).filter(Boolean).map((e) => renderFigure(e)).join("")}</div>`;
for (const m of MUSCLE_ORDER) {
  const items = list.filter((e) => e.primary_muscle === m);
  if (!items.length) continue;
  html += `<h2>${MUSCLE_LABEL[m]} (${items.length})</h2><div class="grid">`;
  for (const e of items) html += `<div class="card">${renderFigure(e)}<div><div class="n">${esc(e.name)}</div><div class="p">${pickPose(e)}</div></div></div>`;
  html += `</div>`;
}
fs.writeFileSync(output, html + "</body></html>");
console.log(`galeria: ${output}`);
