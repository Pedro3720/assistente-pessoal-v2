import type { Equipment, Muscle } from "@/types/gym";
import { muscleColor } from "../constants";
import { BODY, FOREARM, HAND, HEAD_R, NECK, SHIN, THIGH, TORSO, UPPER_ARM, type PartArt, type PartId } from "./body";
import { POSES, lerpFrame, type Frame, type PoseDef, type Prim, type Pt } from "./poses";
import { pickPose } from "./pick";

export interface FigureInput {
  name: string;
  equipment: Equipment;
  primary_muscle: Muscle;
  secondary_muscles: Muscle[];
}

// Cores (Onda 38): corpo opaco com contorno só por fora, linhas internas finas entre os músculos.
const LINE = "#9aa3b4";
const FILL = "#262e3d";
const DETAIL = "rgba(255,255,255,0.42)";
const GEAR = "rgba(255,255,255,0.92)";
const GEAR_DIM = "rgba(255,255,255,0.4)";
const SCENE = "rgba(255,255,255,0.22)";
const SECONDARY = 0.45;
const FAR_OPACITY = 0.45;
const FAR: Pt = [-0.9, -0.5];

const rad = (a: number) => (a * Math.PI) / 180;
const at = (p: Pt, a: number, len: number): Pt => [p[0] + Math.cos(rad(a)) * len, p[1] + Math.sin(rad(a)) * len];
const add = (p: Pt, q: Pt): Pt => [p[0] + q[0], p[1] + q[1]];
const sub = (p: Pt, q: Pt): Pt => [p[0] - q[0], p[1] - q[1]];
const f = (n: number) => String(Math.round(n * 100) / 100);
const fp = (p: Pt) => `${f(p[0])} ${f(p[1])}`;

const line = (p: Pt, q: Pt, w: number, color: string) =>
  `<line x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(q[0])}" y2="${f(q[1])}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const circle = (p: Pt, r: number, fill: string) => `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r}" fill="${fill}"/>`;
const ring = (p: Pt, r: number, w: number, color: string) =>
  `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
const rect = (x: number, y: number, w: number, h: number, color: string, rx = 0.6) =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${rx}" fill="${color}"/>`;

function prim(p: Prim, color: string): string {
  if ("l" in p) return line([p.l[0], p.l[1]], [p.l[2], p.l[3]], p.w ?? 1.6, color);
  if ("r" in p) return rect(p.r[0], p.r[1], p.r[2], p.r[3], color, p.rx ?? 0);
  return ring([p.c[0], p.c[1]], p.c[2], 1.6, color);
}

type Paint = Partial<Record<Muscle, number>>;
type View = PoseDef["view"];
interface Item {
  id: string;
  p: Pt;
  deg: number;
  flip: boolean;
  sx?: number;
}

const tf = (it: Item) => {
  const sx = it.sx ?? 1;
  return `translate(${fp(it.p)}) rotate(${f(it.deg)})${sx !== 1 || it.flip ? ` scale(${f(sx)} ${it.flip ? -1 : 1})` : ""}`;
};
const use = (href: string, it: Item) => `<use href="#${href}" transform="${tf(it)}"/>`;

/**
 * Cadeia de peças (braço, perna, tronco): contorno só por fora, sem costura nas juntas, e os músculos por cima.
 * A arte de cada peça fica uma vez só na página (figureSprite); aqui só entram posição e cores.
 */
function chain(items: Item[], opacity = 1): string {
  let s = `<g${opacity < 1 ? ` opacity="${opacity}"` : ""}>`;
  s += `<g fill="${LINE}" stroke="${LINE}" stroke-width="1.1" stroke-linejoin="round">${items.map((it) => use(`zf-${it.id}-o`, it)).join("")}</g>`;
  s += `<g fill="${FILL}">${items.map((it) => use(`zf-${it.id}-o`, it)).join("")}</g>`;
  s += items.map((it) => use(`zf-${it.id}-d`, it)).join("");
  return s + "</g>";
}

/** Cores dos músculos para as peças do sprite: variável CSS por músculo (cor e opacidade). */
function paintStyle(paint: Paint): string {
  return Object.entries(paint)
    .map(([m, k]) => `--zf-${m}:${muscleColor(m as Muscle)}${k && k < 1 ? `;--zf-${m}-o:${k}` : ""}`)
    .join(";");
}

/** Arte das peças, uma vez por página: contorno (-o) e músculos com linhas (-d). Os músculos leem a cor de --zf-<músculo>. */
export function figureSprite(): string {
  let defs = "";
  for (const view of Object.keys(BODY) as View[]) {
    for (const [part, art] of Object.entries(BODY[view]) as [PartId, PartArt][]) {
      if (!art.outline) continue;
      defs += `<g id="zf-${view}-${part}-o"><path d="${art.outline}"/></g>`;
      let d = "";
      for (const r of art.muscles)
        d += `<path d="${r.d}" style="fill:var(--zf-${r.m},none);fill-opacity:var(--zf-${r.m}-o,1)" stroke="${DETAIL}" stroke-width="0.35"/>`;
      for (const l of art.lines) d += `<path d="${l}" fill="none" stroke="${DETAIL}" stroke-width="0.35" stroke-linecap="round"/>`;
      defs += `<g id="zf-${view}-${part}-d">${d}</g>`;
    }
  }
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${defs}</defs></svg>`;
}

interface Joints {
  neck: Pt;
  down: number;
  shoulder: Pt;
  hip: Pt;
  head: Pt;
}

function joints(fr: Frame, view: View): Joints {
  const neck = at(fr.hip, fr.torso, TORSO);
  const down = fr.torso + 180;
  const lift = fr.shrug ?? 0;
  if (view === "side") return { neck, down, shoulder: at(neck, down, 2.2 - lift), hip: fr.hip, head: at(neck, fr.torso, NECK + HEAD_R - 0.4) };
  const lat: Pt = [Math.cos(rad(fr.torso + 90)), Math.sin(rad(fr.torso + 90))];
  const base = at(neck, down, 2.1 - lift);
  return {
    neck,
    down,
    shoulder: [base[0] - lat[0] * 4.9, base[1] - lat[1] * 4.9],
    hip: [fr.hip[0] - lat[0] * 2.7, fr.hip[1] - lat[1] * 2.7],
    head: at(neck, fr.torso, NECK + HEAD_R - 0.6),
  };
}

interface Limbs {
  legs: string;
  arms: string;
  hand: Pt;
  ankle: Pt;
  /** Pontos do braço e da perna, para o enquadramento das listas. */
  armPts: Pt[];
  legPts: Pt[];
}

function limbs(fr: Frame, far: boolean, shoulder: Pt, hip: Pt, flip: boolean, opacity: number, view: View): Limbs {
  const arm = far ? (fr.armFar ?? fr.arm) : fr.arm;
  const leg = far ? (fr.legFar ?? fr.leg) : fr.leg;
  const footA = far ? (fr.footFar ?? fr.foot ?? leg[1] - 90) : (fr.foot ?? leg[1] - 90);
  const ak = fr.armK ?? 1;
  const tk = fr.thighK ?? 1;
  const elbow = at(shoulder, arm[0], UPPER_ARM * ak);
  const wrist = at(elbow, arm[1], FOREARM * ak);
  const hand = at(wrist, arm[1], (HAND * ak) / 2 + 0.3);
  const knee = at(hip, leg[0], THIGH * tk);
  const ankle = at(knee, leg[1], SHIN);
  const legs = chain(
    [
      { id: `${view}-thigh`, p: hip, deg: leg[0], flip, sx: tk },
      { id: `${view}-shin`, p: knee, deg: leg[1], flip },
      { id: `${view}-foot`, p: ankle, deg: view === "side" ? footA : leg[1], flip: view === "side" && flip },
    ],
    opacity,
  );
  const arms = chain(
    [
      { id: `${view}-upper`, p: shoulder, deg: arm[0], flip, sx: ak },
      { id: `${view}-fore`, p: elbow, deg: arm[1], flip, sx: ak },
      { id: `${view}-hand`, p: wrist, deg: arm[1], flip, sx: ak },
    ],
    opacity,
  );
  const toe = at(ankle, view === "side" ? footA : leg[1], 3.6);
  return { legs, arms, hand, ankle, armPts: [shoulder, elbow, wrist, hand], legPts: [hip, knee, ankle, toe] };
}

/** Ponto de apoio (pé ou mão de cá) de um quadro, para o anchor. */
function anchorPoint(pose: PoseDef, fr: Frame): Pt {
  const j = joints(fr, pose.view);
  const l = limbs(fr, false, j.shoulder, j.hip, false, 1, pose.view);
  return pose.anchor === "hand" ? l.hand : l.ankle;
}

function frameAt(pose: PoseDef, t: number): Frame {
  const fr = lerpFrame(pose.start, pose.peak, t);
  if (!pose.anchor || t === 0) return fr;
  const shift = sub(anchorPoint(pose, pose.start), anchorPoint(pose, fr));
  return { ...fr, hip: add(fr.hip, shift) };
}

function gear(eq: Equipment, p: Pt, dim = false): string {
  const c = dim ? GEAR_DIM : GEAR;
  switch (eq) {
    case "barbell":
    case "smith":
      return ring(p, 3.4, 1.4, c) + circle(p, 0.9, c);
    case "dumbbell":
      return circle(p, 1.9, c) + ring(p, 2.7, 0.7, c);
    case "kettlebell":
      return ring(add(p, [0, -0.6]), 1.4, 0.9, c) + circle(add(p, [0, 2.5]), 2.7, c);
    case "plate":
      return ring(p, 3.4, 2.2, c);
    case "cable":
      return circle(p, 1.1, c);
    default:
      return "";
  }
}

/** Halter visto de frente: barrinha com dois discos. */
const dumbbellFront = (h: Pt) =>
  line([h[0] - 2.2, h[1]], [h[0] + 2.2, h[1]], 0.9, GEAR) + rect(h[0] - 3.2, h[1] - 1.6, 1.3, 3.2, GEAR, 0.4) + rect(h[0] + 1.9, h[1] - 1.6, 1.3, 3.2, GEAR, 0.4);

function paintOf(ex: FigureInput): Paint {
  const paint: Paint = {};
  for (const m of ex.secondary_muscles) paint[m] = SECONDARY;
  paint[ex.primary_muscle] = 1;
  return paint;
}

function drawSide(ex: FigureInput, pose: PoseDef, fr: Frame, j: Joints, torso: string, head: string, out: string[]) {
  const flip = pose.flip ?? false;
  const far = limbs(fr, true, add(j.shoulder, FAR), add(j.hip, FAR), flip, FAR_OPACITY, "side");
  const near = limbs(fr, false, j.shoulder, j.hip, flip, 1, "side");
  // corda da polia: da mão (ou do pé, se a postura não usa a mão) até a roldana
  if (ex.equipment === "cable" && pose.cable) {
    const from = pose.load === "none" && /coice|abdu|quadril/.test(ex.name.toLowerCase()) ? near.ankle : near.hand;
    const pole: Pt = [pose.cable[0], pose.cable[1] < 32 ? 2 : 62];
    out.push(line(pose.cable, pole, 1.6, SCENE), line(from, pose.cable, 0.8, GEAR), ring(pose.cable, 1.9, 1.1, GEAR));
  }
  if (ex.equipment === "smith") out.push(line([near.hand[0], 3], [near.hand[0], 60], 1.2, SCENE));
  out.push(far.legs, far.arms);
  if (pose.load === "hands" && (ex.equipment === "dumbbell" || ex.equipment === "kettlebell")) out.push(gear(ex.equipment, far.hand, true));
  out.push(near.legs, torso, head, near.arms);
  const k = flip ? -1 : 1;
  const ant: Pt = [Math.sin(rad(j.down)) * k, -Math.cos(rad(j.down)) * k];
  if (pose.load === "hands") out.push(gear(ex.equipment, near.hand));
  else if (pose.load === "shoulders") out.push(gear(ex.equipment, add(at(j.neck, j.down, 1.6), [-ant[0] * 3.4, -ant[1] * 3.4])));
  else if (pose.load === "hips") out.push(gear(ex.equipment, add(fr.hip, [ant[0] * 5.5, ant[1] * 5.5])));
}

/** Frente e costas: o lado direito da tela é o espelho do esquerdo pelo eixo do tronco. */
/** Espelho pelo eixo do tronco (o lado direito da tela na frente e nas costas). */
function reflector(fr: Frame): (p: Pt) => Pt {
  const [hx, hy] = fr.hip;
  const a = rad(fr.torso), ux = Math.cos(a), uy = Math.sin(a);
  return (p) => {
    const dx = p[0] - hx, dy = p[1] - hy, d = dx * ux + dy * uy;
    return [hx + 2 * d * ux - dx, hy + 2 * d * uy - dy];
  };
}

function drawFront(ex: FigureInput, pose: PoseDef, fr: Frame, j: Joints, torso: string, head: string, out: string[]) {
  const [hx, hy] = fr.hip;
  const mirror = (s: string) => `<g transform="translate(${f(hx)} ${f(hy)}) rotate(${f(fr.torso)}) scale(1 -1) rotate(${f(-fr.torso)}) translate(${f(-hx)} ${f(-hy)})">${s}</g>`;
  const reflect = reflector(fr);
  const L = limbs(fr, false, j.shoulder, j.hip, false, 1, pose.view);
  const R = limbs(fr, true, j.shoulder, j.hip, false, 1, pose.view);
  const rHand = reflect(R.hand);
  const mid: Pt = [(L.hand[0] + rHand[0]) / 2, (L.hand[1] + rHand[1]) / 2];
  const bar = pose.load === "hands" && (pose.bar === true || ex.equipment === "barbell" || ex.equipment === "smith");
  if (ex.equipment === "cable") {
    if (pose.bar) out.push(line(mid, [mid[0], 2], 0.8, GEAR));
    else if (pose.cable) {
      out.push(line(L.hand, pose.cable, 0.8, GEAR), ring(pose.cable, 1.9, 1.1, GEAR));
      if (pose.cables2) {
        const c2 = reflect(pose.cable);
        out.push(line(rHand, c2, 0.8, GEAR), ring(c2, 1.9, 1.1, GEAR));
      }
    }
  }
  if (!pose.noLegs) out.push(L.legs, mirror(R.legs));
  out.push(torso, head);
  if (bar) {
    const dir = sub(rHand, L.hand);
    const len = Math.hypot(dir[0], dir[1]) || 1;
    const u: Pt = [dir[0] / len, dir[1] / len];
    const a = sub(L.hand, [u[0] * 4, u[1] * 4]);
    const b = add(rHand, [u[0] * 4, u[1] * 4]);
    out.push(line(a, b, 1.1, GEAR));
    if (ex.equipment === "barbell" || ex.equipment === "smith") {
      const ang = (Math.atan2(u[1], u[0]) * 180) / Math.PI;
      for (const end of [sub(a, [u[0] * 1.6, u[1] * 1.6]), add(b, [u[0] * 1.6, u[1] * 1.6])])
        out.push(`<rect x="${f(end[0] - 0.9)}" y="${f(end[1] - 3.6)}" width="1.8" height="7.2" rx="0.6" fill="${GEAR}" transform="rotate(${f(ang)} ${fp(end)})"/>`);
    }
  }
  out.push(L.arms, mirror(R.arms));
  if (pose.load === "hands" && !bar) {
    for (const h of [L.hand, rHand]) {
      if (ex.equipment === "dumbbell") out.push(dumbbellFront(h));
      else if (ex.equipment === "kettlebell" || ex.equipment === "plate") out.push(gear(ex.equipment, h));
    }
  }
}

/** Folga em volta dos pontos do corpo: metade da largura do membro mais o peso na mão. */
const FIT_PAD = 3.6;

/** Quadrado em volta do corpo nos quadros de início e pico (chão, aparelho e cabos ficam de fora). */
function bodyBox(pose: PoseDef): string {
  const pts: Pt[] = [];
  for (const t of [0, 1]) {
    const fr = frameAt(pose, t);
    const j = joints(fr, pose.view);
    pts.push([j.head[0] - HEAD_R, j.head[1] - HEAD_R], [j.head[0] + HEAD_R, j.head[1] + HEAD_R], j.neck, fr.hip);
    if (pose.view === "side") {
      for (const far of [false, true]) {
        const l = far ? limbs(fr, true, add(j.shoulder, FAR), add(j.hip, FAR), false, 1, "side") : limbs(fr, false, j.shoulder, j.hip, false, 1, "side");
        pts.push(...l.armPts, ...l.legPts);
      }
    } else {
      const reflect = reflector(fr);
      const L = limbs(fr, false, j.shoulder, j.hip, false, 1, pose.view);
      const R = limbs(fr, true, j.shoulder, j.hip, false, 1, pose.view);
      pts.push(...L.armPts, ...R.armPts.map(reflect));
      if (!pose.noLegs) pts.push(...L.legPts, ...R.legPts.map(reflect));
    }
  }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const side = Math.min(64, Math.max(x1 - x0, y1 - y0) + FIT_PAD * 2);
  return [(x0 + x1 - side) / 2, (y0 + y1 - side) / 2, side, side].map(f).join(" ");
}

/** SVG de um quadro: t = 0 é o início do movimento, t = 1 o pico. Com fit, o quadro enquadra só o corpo (listas). */
function draw(ex: FigureInput, pose: PoseDef, t: number, fit = false): string {
  const fr = frameAt(pose, t);
  const paint = paintOf(ex);
  const j = joints(fr, pose.view);
  const out: string[] = [];
  for (const s of pose.scene ?? []) out.push(prim(s, SCENE));
  const framed = ex.equipment === "machine" || ex.equipment === "smith" || ex.equipment === "cable";
  if (framed) for (const s of pose.machine ?? []) out.push(prim(s, SCENE));
  const head = `<circle cx="${f(j.head[0])}" cy="${f(j.head[1])}" r="${HEAD_R}" fill="${FILL}" stroke="${LINE}" stroke-width="0.55"/>`;
  const torso = chain([{ id: `${pose.view}-torso`, p: j.neck, deg: j.down, flip: pose.flip ?? false }]);
  if (pose.view === "side") drawSide(ex, pose, fr, j, torso, head, out);
  else drawFront(ex, pose, fr, j, torso, head, out);
  return `<svg viewBox="${fit ? bodyBox(pose) : "0 0 64 64"}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style="${paintStyle(paint)}">${out.join("")}</svg>`;
}

/** SVG do boneco fazendo o exercício num instante t (0 = início, 1 = pico), com o músculo principal pintado. */
export function renderFigure(ex: FigureInput, t = 1, fit = false): string {
  return draw(ex, POSES[pickPose(ex)], t, fit);
}

/** Gerador de quadros para a animação, com a pose já escolhida. */
export function figureRig(ex: FigureInput): (t: number) => string {
  const pose = POSES[pickPose(ex)];
  return (t) => draw(ex, pose, t);
}

const cache = new Map<string, string>();

/** renderFigure no pico, com cache (as listas desenham o mesmo exercício várias vezes). fit: enquadra só o corpo. */
export function figureSvg(ex: FigureInput, fit = false): string {
  const key = `${fit ? 1 : 0}|${ex.name}|${ex.equipment}|${ex.primary_muscle}|${ex.secondary_muscles.join(",")}`;
  let svg = cache.get(key);
  if (!svg) {
    svg = renderFigure(ex, 1, fit);
    if (cache.size > 1000) cache.clear();
    cache.set(key, svg);
  }
  return svg;
}
