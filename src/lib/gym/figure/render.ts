import type { Equipment, Muscle } from "@/types/gym";
import { muscleColor } from "../constants";
import { POSES, type Pose, type Prim, type Pt } from "./poses";
import { pickPose } from "./pick";

export interface FigureInput {
  name: string;
  equipment: Equipment;
  primary_muscle: Muscle;
  secondary_muscles: Muscle[];
}

// Medidas do corpo (unidades do quadro 64 × 64)
const TORSO = 17;
const NECK = 2.4;
const HEAD_R = 4.3;
const UPPER_ARM = 9.5;
const FOREARM = 8.6;
const THIGH = 11.5;
const SHIN = 11;
const FOOT = 3.6;
const W = { torso: 7, neck: 3.4, upper: 4.6, fore: 3.9, thigh: 5.8, shin: 4.6, foot: 3 };
const FAR: Pt = [-1.3, -1.1];

const BODY = "rgba(255,255,255,0.86)";
const BODY_FAR = "rgba(255,255,255,0.36)";
const GEAR = "rgba(255,255,255,0.5)";
const SCENE = "rgba(255,255,255,0.2)";

const rad = (a: number) => (a * Math.PI) / 180;
const at = (p: Pt, a: number, len: number): Pt => [p[0] + Math.cos(rad(a)) * len, p[1] + Math.sin(rad(a)) * len];
const add = (p: Pt, q: Pt): Pt => [p[0] + q[0], p[1] + q[1]];
const lerp = (p: Pt, q: Pt, t: number): Pt => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const f = (n: number) => Math.round(n * 100) / 100;

function line(p: Pt, q: Pt, width: number, color: string, cap: "round" | "butt" = "round", opacity = 1): string {
  return `<line x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(q[0])}" y2="${f(q[1])}" stroke="${color}" stroke-width="${width}" stroke-linecap="${cap}"${opacity < 1 ? ` stroke-opacity="${opacity}"` : ""}/>`;
}
const circle = (p: Pt, r: number, fill: string, opacity = 1) =>
  `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r}" fill="${fill}"${opacity < 1 ? ` fill-opacity="${opacity}"` : ""}/>`;
const ring = (p: Pt, r: number, width: number, color: string) =>
  `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r}" fill="none" stroke="${color}" stroke-width="${width}"/>`;

function prim(p: Prim, color: string): string {
  if ("l" in p) return line([p.l[0], p.l[1]], [p.l[2], p.l[3]], p.w ?? 1.6, color);
  if ("r" in p) return `<rect x="${p.r[0]}" y="${p.r[1]}" width="${p.r[2]}" height="${p.r[3]}" rx="${p.rx ?? 0}" fill="${color}"/>`;
  return ring([p.c[0], p.c[1]], p.c[2], 1.6, color);
}

interface Segment {
  a: Pt;
  b: Pt;
  w: number;
}

/** Normal da frente do segmento (de cima para baixo): de perfil olhando para a direita, a frente fica à direita. */
function front(s: Segment, flip: boolean): Pt {
  const dx = s.b[0] - s.a[0];
  const dy = s.b[1] - s.a[1];
  const len = Math.hypot(dx, dy) || 1;
  const k = flip ? -1 : 1;
  return [(dy / len) * k, (-dx / len) * k];
}

/** Metade da frente (+1) ou de trás (-1) de um segmento, entre t0 e t1. */
function half(s: Segment, side: 1 | -1, flip: boolean, color: string, opacity: number, t0 = 0, t1 = 1): string {
  const n = front(s, flip);
  const off: Pt = [n[0] * side * (s.w / 4), n[1] * side * (s.w / 4)];
  return line(add(lerp(s.a, s.b, t0), off), add(lerp(s.a, s.b, t1), off), s.w / 2, color, "butt", opacity);
}

interface Body {
  neck: Pt;
  shoulder: Pt;
  head: Pt;
  hip: Pt;
  torso: Segment;
  upper: Segment;
  fore: Segment;
  thigh: Segment;
  shin: Segment;
  foot: Segment;
}

function limbs(pose: Pose, far: boolean, shoulder: Pt, hip: Pt): Pick<Body, "upper" | "fore" | "thigh" | "shin" | "foot"> {
  const arm = far ? (pose.armFar ?? pose.arm) : pose.arm;
  const leg = far ? (pose.legFar ?? pose.leg) : pose.leg;
  const footA = far ? (pose.footFar ?? pose.foot ?? leg[1] - 90) : (pose.foot ?? leg[1] - 90);
  const s = far ? add(shoulder, FAR) : shoulder;
  const h = far ? add(hip, FAR) : hip;
  const elbow = at(s, arm[0], UPPER_ARM);
  const hand = at(elbow, arm[1], FOREARM);
  const knee = at(h, leg[0], THIGH);
  const ankle = at(knee, leg[1], SHIN);
  return {
    upper: { a: s, b: elbow, w: W.upper },
    fore: { a: elbow, b: hand, w: W.fore },
    thigh: { a: h, b: knee, w: W.thigh },
    shin: { a: knee, b: ankle, w: W.shin },
    foot: { a: ankle, b: at(ankle, footA, FOOT), w: W.foot },
  };
}

type Paint = { color: string; opacity: number };

/** Pinta um músculo sobre o corpo (membros de um lado). */
function paintMuscle(m: Muscle, b: Body, flip: boolean, p: Paint, part: "torso" | "arm" | "leg"): string {
  const { color, opacity } = p;
  if (part === "torso") {
    switch (m) {
      case "chest":
        return half(b.torso, 1, flip, color, opacity, 0.12, 0.46);
      case "abs":
        return half(b.torso, 1, flip, color, opacity, 0.5, 0.96);
      case "lats":
        return half(b.torso, -1, flip, color, opacity, 0.16, 0.62);
      case "lower_back":
        return half(b.torso, -1, flip, color, opacity, 0.62, 1);
      case "traps":
        return half(b.torso, -1, flip, color, opacity, 0, 0.22) + line(b.neck, at(b.neck, angle(b.hip, b.neck), NECK + 0.6), W.neck, color, "round", opacity);
      case "glutes": {
        const n = front(b.torso, flip);
        return circle(add(b.hip, [-n[0] * 2.6, -n[1] * 2.6]), 3.5, color, opacity);
      }
      case "abductors":
        return circle(b.hip, 3, color, opacity);
      default:
        return "";
    }
  }
  if (part === "arm") {
    switch (m) {
      case "biceps":
        return half(b.upper, 1, flip, color, opacity);
      case "triceps":
        return half(b.upper, -1, flip, color, opacity);
      case "forearms":
        return line(b.fore.a, b.fore.b, W.fore * 0.7, color, "round", opacity);
      default:
        return "";
    }
  }
  switch (m) {
    case "quads":
      return half(b.thigh, 1, flip, color, opacity, 0.08, 1);
    case "hamstrings":
      return half(b.thigh, -1, flip, color, opacity, 0.1, 1);
    case "adductors":
      return line(lerp(b.thigh.a, b.thigh.b, 0.15), lerp(b.thigh.a, b.thigh.b, 0.85), W.thigh * 0.42, color, "round", opacity);
    case "calves":
      return half(b.shin, -1, flip, color, opacity, 0, 0.7);
    default:
      return "";
  }
}

const angle = (from: Pt, to: Pt) => (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;

function gear(eq: Equipment, p: Pt, dim = false): string {
  const c = dim ? "rgba(255,255,255,0.28)" : GEAR;
  switch (eq) {
    case "barbell":
    case "smith":
      return ring(p, 4.4, 1.8, c) + circle(p, 1.2, c);
    case "dumbbell":
      return circle(p, 2.5, c) + ring(p, 3.4, 0.9, c);
    case "kettlebell":
      return ring(add(p, [0, -0.6]), 1.5, 1, c) + circle(add(p, [0, 2.6]), 2.8, c);
    case "plate":
      return ring(p, 3.9, 2.4, c);
    default:
      return "";
  }
}

/** SVG do bonequinho fazendo o exercício, com o músculo principal pintado e os de apoio mais claros. */
export function renderFigure(ex: FigureInput): string {
  const pose: Pose = POSES[pickPose(ex)];
  const flip = pose.flip ?? false;
  const hip = pose.hip;
  const neck = at(hip, pose.torso, TORSO);
  const shoulder = at(hip, pose.torso, TORSO - 1.6);
  const head = at(neck, pose.torso, NECK + HEAD_R);
  const torso: Segment = { a: neck, b: hip, w: W.torso };
  const near: Body = { neck, shoulder, head, hip, torso, ...limbs(pose, false, shoulder, hip) };
  const far: Body = { neck, shoulder, head, hip, torso, ...limbs(pose, true, shoulder, hip) };

  const muscles: [Muscle, Paint][] = [
    ...ex.secondary_muscles.filter((m) => m !== ex.primary_muscle).map((m) => [m, { color: muscleColor(m), opacity: 0.45 }] as [Muscle, Paint]),
    [ex.primary_muscle, { color: muscleColor(ex.primary_muscle), opacity: 1 }],
  ];
  const paint = (b: Body, part: "torso" | "arm" | "leg", dim: boolean) =>
    muscles.map(([m, p]) => paintMuscle(m, b, flip, dim ? { ...p, opacity: p.opacity * 0.5 } : p, part)).join("");

  const out: string[] = [];
  for (const s of pose.scene ?? []) out.push(prim(s, SCENE));
  const framed = ex.equipment === "machine" || ex.equipment === "smith" || ex.equipment === "cable";
  if (framed) for (const s of pose.machine ?? []) out.push(prim(s, SCENE));

  // corda da polia: da mão (ou do pé, se a postura não usa a mão) até a roldana
  if (ex.equipment === "cable" && pose.cable) {
    const from = pose.load === "none" && /coice|abdu|quadril/.test(ex.name.toLowerCase()) ? near.foot.a : near.fore.b;
    const pole: Pt = [pose.cable[0], pose.cable[1] < 32 ? 2 : 62];
    out.push(line(pose.cable, pole, 1.6, SCENE), line(from, pose.cable, 0.9, GEAR), ring(pose.cable, 2, 1.2, GEAR));
  }
  if (ex.equipment === "smith") {
    const x = near.fore.b[0];
    out.push(line([x, 3], [x, 60], 1.2, SCENE));
  }

  // lado de lá (mais apagado)
  for (const seg of [far.thigh, far.shin, far.foot]) out.push(line(seg.a, seg.b, seg.w, BODY_FAR));
  out.push(paint(far, "leg", true));
  for (const seg of [far.upper, far.fore]) out.push(line(seg.a, seg.b, seg.w, BODY_FAR));
  out.push(paint(far, "arm", true));

  // tronco, pescoço e cabeça
  out.push(line(torso.a, torso.b, W.torso, BODY), line(neck, at(neck, pose.torso, NECK + 1), W.neck, BODY), circle(head, HEAD_R, BODY));
  out.push(paint(near, "torso", false));

  // lado de cá
  for (const seg of [near.thigh, near.shin, near.foot]) out.push(line(seg.a, seg.b, seg.w, BODY));
  out.push(paint(near, "leg", false));
  for (const seg of [near.upper, near.fore]) out.push(line(seg.a, seg.b, seg.w, BODY));
  out.push(paint(near, "arm", false));

  // ombro por cima da raiz do braço
  for (const [m, p] of muscles) if (m === "shoulders") out.push(circle(shoulder, 3.2, p.color, p.opacity));

  // carga
  if (pose.load === "hands") {
    if (ex.equipment === "dumbbell" || ex.equipment === "kettlebell") out.push(gear(ex.equipment, far.fore.b, true));
    out.push(gear(ex.equipment, near.fore.b));
  } else if (pose.load === "shoulders") {
    const n = front(torso, flip);
    out.push(gear(ex.equipment, add(neck, [-n[0] * 4.6, -n[1] * 4.6 + 1])));
  } else if (pose.load === "hips") {
    const n = front(torso, flip);
    out.push(gear(ex.equipment, add(hip, [n[0] * 5.5, n[1] * 5.5])));
  }

  return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${out.join("")}</svg>`;
}

const cache = new Map<string, string>();

/** renderFigure com cache (as listas desenham o mesmo exercício várias vezes). */
export function figureSvg(ex: FigureInput): string {
  const key = `${ex.name}|${ex.equipment}|${ex.primary_muscle}|${ex.secondary_muscles.join(",")}`;
  let svg = cache.get(key);
  if (!svg) {
    svg = renderFigure(ex);
    if (cache.size > 1000) cache.clear();
    cache.set(key, svg);
  }
  return svg;
}
