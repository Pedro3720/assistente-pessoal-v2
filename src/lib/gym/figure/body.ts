import type { Muscle } from "@/types/gym";

/**
 * Arte das peças do boneco (Onda 38), nas vistas de frente, de costas e de perfil.
 * Cada peça fica no seu próprio sistema: pivô na articulação de cima em (0, 0) e eixo apontando para +x.
 * Perfil: o lado -y é a frente do corpo (olhando para a direita, com a peça apontando para baixo).
 * Frente e costas: nos membros, o lado -y é o de dentro e o +y o de fora (membro do lado esquerdo da tela).
 */

export type View = "front" | "back" | "side";
export type PartId = "head" | "torso" | "upper" | "fore" | "hand" | "thigh" | "shin" | "foot";
export interface MusclePath {
  m: Muscle;
  d: string;
}
export interface PartArt {
  /** do pivô de cima ao pivô de baixo, em unidades do quadro 64 */
  len: number;
  outline: string;
  lines: string[];
  muscles: MusclePath[];
}

type P = [number, number];
type Knots = [number, number][];

export const TORSO = 17;
export const UPPER_ARM = 9.5;
export const FOREARM = 8.6;
export const HAND = 2.6;
export const THIGH = 11.5;
export const SHIN = 11;
export const HEAD_R = 4.3;
export const NECK = 2;

const f = (n: number) => String(Math.round(n * 100) / 100);
const fp = (p: P) => `${f(p[0])} ${f(p[1])}`;

/** Curva suave (Catmull-Rom) fechada passando pelos pontos. */
function smooth(pts: P[]): string {
  const n = pts.length;
  const get = (i: number) => pts[(i + n) % n];
  let d = `M${fp(pts[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${fp(c1)} ${fp(c2)} ${fp(p2)}`;
  }
  return d + "Z";
}

function widthAt(knots: Knots, x: number): number {
  if (x <= knots[0][0]) return knots[0][1];
  for (let i = 1; i < knots.length; i++) {
    const [x1, w1] = knots[i];
    const [x0, w0] = knots[i - 1];
    if (x <= x1) return w0 + ((w1 - w0) * (x - x0)) / (x1 - x0);
  }
  return knots[knots.length - 1][1];
}

interface Shape {
  len: number;
  neg: Knots;
  pos: Knots;
}

/** Contorno a partir dos dois perfis de largura (neg = lado -y, pos = lado +y), com pontas arredondadas. */
function outlineOf(s: Shape, capA: number, capB: number): string {
  const { neg, pos } = s;
  const last = neg[neg.length - 1];
  const pts: P[] = [
    [neg[0][0] - neg[0][1] * capA, 0],
    ...neg.map(([x, w]): P => [x, -w]),
    [last[0] + last[1] * capB, 0],
    ...[...pos].reverse().map(([x, w]): P => [x, w]),
  ];
  return smooth(pts);
}

/** Ventre de músculo encostado na borda do lado s, afinando nas pontas. */
function edge(s: Shape, side: -1 | 1, x0: number, x1: number, depth: number, inset = 0.12): string {
  const knots = side < 0 ? s.neg : s.pos;
  const N = 7;
  const out: P[] = [];
  const inn: P[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = x0 + (x1 - x0) * t;
    const w = widthAt(knots, x) - inset;
    out.push([x, side * w]);
    if (i > 0 && i < N) inn.push([x, side * w * (1 - depth * Math.sin(Math.PI * t))]);
  }
  return smooth([...out, ...inn.reverse()]);
}

/** Músculo no meio da peça: lente entre x0 e x1, centrada em cy. */
function lens(x0: number, x1: number, cy: number, hw: number, pow = 0.7): string {
  const N = 8;
  const top: P[] = [];
  const bot: P[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = x0 + (x1 - x0) * t, h = hw * Math.pow(Math.sin(Math.PI * t), pow);
    top.push([x, cy - h]);
    if (i > 0 && i < N) bot.push([x, cy + h]);
  }
  return smooth([...top, ...bot.reverse()]);
}

const mirror = (pts: P[]): P[] => pts.map(([x, y]): P => [x, -y]);
const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  smooth(Array.from({ length: 8 }, (_, i): P => [cx + rx * Math.cos((i * Math.PI) / 4), cy + ry * Math.sin((i * Math.PI) / 4)]));
const both = (m: Muscle, pts: P[]): MusclePath[] => [
  { m, d: smooth(pts) },
  { m, d: smooth(mirror(pts)) },
];

function make(len: number, neg: Knots, pos: Knots, capA: number, capB: number, muscles: (s: Shape) => MusclePath[], lines: (s: Shape) => string[] = () => []): PartArt {
  const s: Shape = { len, neg, pos };
  return { len, outline: outlineOf(s, capA, capB), muscles: muscles(s), lines: lines(s) };
}

const HEAD: PartArt = { len: 0, outline: ellipse(0, 0, HEAD_R, HEAD_R), muscles: [], lines: [] };

function sideArt(): Record<PartId, PartArt> {
  const torso = make(
    TORSO,
    [[-2.6, 1.3], [0, 1.6], [1.4, 2.9], [3.4, 4.0], [5.2, 4.3], [7, 3.6], [9, 3.2], [12, 3.3], [15, 3.5], [17, 3.3], [18.6, 2.2]],
    [[-2.6, 1.4], [0, 2.0], [1.6, 3.4], [4, 3.9], [7, 3.8], [10, 3.2], [13, 3.0], [15.5, 3.9], [17.5, 4.4], [19, 3.4]],
    0.3, 0.6,
    (s) => [
      { m: "chest", d: edge(s, -1, 1.2, 7.4, 0.6) },
      { m: "abs", d: edge(s, -1, 7.8, 16.4, 0.5) },
      { m: "traps", d: edge(s, 1, -2.2, 3.6, 0.55) },
      { m: "lats", d: edge(s, 1, 3.8, 11.6, 0.6) },
      { m: "lower_back", d: edge(s, 1, 11.6, 15.3, 0.5) },
      { m: "glutes", d: edge(s, 1, 15.0, 19.2, 0.8) },
    ],
    (s) => [10.2, 12.6, 14.8].map((x) => { const w = widthAt(s.neg, x); return `M${f(x)} ${f(-w + 0.15)}L${f(x)} ${f(-w * 0.62)}`; }),
  );
  const upper = make(UPPER_ARM, [[0, 2.0], [2.5, 2.3], [5, 2.5], [7.5, 1.9], [9.5, 1.5]], [[0, 2.1], [2.5, 2.5], [5, 2.3], [7.5, 1.8], [9.5, 1.5]], 0.9, 0.7, (s) => [
    { m: "biceps", d: edge(s, -1, 2.6, 8.9, 0.85) },
    { m: "triceps", d: edge(s, 1, 2.2, 8.9, 0.8) },
    { m: "shoulders", d: smooth([[-1.9, 0], [-1.3, -1.8], [0.8, -2.25], [3, -1.4], [5, 0.1], [3, 1.7], [0.8, 2.35], [-1.3, 1.9]]) },
  ]);
  const fore = make(FOREARM, [[0, 1.5], [1.8, 1.9], [4, 1.6], [7, 1.1], [8.6, 0.95]], [[0, 1.5], [2, 1.75], [5, 1.35], [8.6, 0.95]], 0.6, 0.6, () => [
    { m: "forearms", d: lens(0.5, 6.6, -0.15, 1.45, 0.7) },
  ]);
  const hand = make(HAND, [[0, 0.9], [1.3, 1.1], [2.4, 0.8]], [[0, 0.9], [1.3, 1.05], [2.4, 0.75]], 0.4, 0.9, () => []);
  const thigh = make(THIGH, [[0, 3.0], [2.5, 3.3], [6, 3.1], [9.5, 2.3], [11.5, 2.0]], [[0, 3.3], [2.5, 3.2], [6, 2.9], [9.5, 2.2], [11.5, 2.0]], 0.5, 0.7, (s) => [
    { m: "quads", d: edge(s, -1, 1.0, 11.1, 0.95) },
    { m: "hamstrings", d: edge(s, 1, 1.8, 10.7, 0.85) },
    { m: "abductors", d: lens(-1.2, 3.4, 0.3, 1.5, 0.6) },
    { m: "adductors", d: lens(3.4, 8.4, 0.4, 0.65, 0.7) },
  ]);
  const shin = make(SHIN, [[0, 2.0], [3, 1.9], [7, 1.4], [11, 1.05]], [[0, 2.0], [2.6, 2.8], [5.5, 2.3], [8.5, 1.3], [11, 1.05]], 0.6, 0.5, (s) => [
    { m: "calves", d: edge(s, 1, 0.8, 8.9, 0.9) },
  ]);
  const foot: PartArt = { len: 3.9, outline: smooth([[-1.4, 0.1], [-1.4, 1.4], [0.6, 1.6], [3.4, 1.45], [4.1, 1.0], [2.4, 0.15], [0.3, -0.7]]), muscles: [], lines: [] };
  return { head: HEAD, torso, upper, fore, hand, thigh, shin, foot };
}

function frontBackArt(back: boolean): Record<PartId, PartArt> {
  const torsoKnots: Knots = [[-2.6, 1.6], [0, 2.0], [0.8, 4.5], [1.6, 6.2], [3.2, 6.4], [6, 5.8], [9, 4.5], [12, 4.4], [14.5, 5.0], [17, 5.4], [18.8, 4.2]];
  const torso = make(
    TORSO, torsoKnots, torsoKnots, 0.3, 0.7,
    () =>
      back
        ? [
            { m: "traps", d: smooth([[-2.4, 0.9], [0.4, 5.6], [1.5, 5.9], [4.6, 2.4], [9.6, 0], [4.6, -2.4], [1.5, -5.9], [0.4, -5.6], [-2.4, -0.9]]) },
            ...both("lats", [[4.4, 2.7], [3.5, 5.9], [6.5, 5.7], [10, 4.5], [12.9, 2.6], [11.4, 1.3]]),
            { m: "lower_back", d: smooth([[10.4, 0], [11.4, 2.2], [15.4, 2.4], [16.2, 0], [15.4, -2.4], [11.4, -2.2]]) },
            { m: "glutes", d: ellipse(17.3, 2.7, 2.4, 2.6) },
            { m: "glutes", d: ellipse(17.3, -2.7, 2.4, 2.6) },
          ]
        : [
            ...both("traps", [[-0.8, 1.5], [0.6, 4.4], [1.3, 3.6], [0.6, 1.9]]),
            ...both("chest", [[1.6, 0.4], [1.7, 5.3], [3.6, 6.0], [6.2, 5.0], [7.0, 2.6], [6.6, 0.4]]),
            ...both("abs", [[7.5, 0.35], [7.4, 2.3], [15.4, 2.0], [16.3, 0.35]]),
            ...both("abs", [[7.7, 2.9], [8.6, 4.4], [13, 4.2], [15, 4.6], [14.2, 2.6]]),
          ],
    () => (back ? ["M2 0L9.6 0"] : [9.7, 11.9, 14.0].map((x) => `M${f(x)} -2.2L${f(x)} 2.2`)),
  );
  const upper = make(UPPER_ARM, [[0, 1.6], [3, 2.0], [5.5, 2.1], [9.5, 1.5]], [[0, 2.4], [2.5, 2.5], [5.5, 2.0], [9.5, 1.6]], 0.9, 0.7, () => [
    { m: "shoulders", d: smooth([[-1.9, 0.3], [-1.2, -1.3], [0.6, -1.6], [2.6, -0.5], [4.8, 1.1], [3.6, 2.35], [1.2, 2.6], [-0.9, 2.1]]) },
    back ? { m: "triceps", d: lens(2.6, 9.0, 0.1, 1.65, 0.7) } : { m: "biceps", d: lens(3.0, 8.9, -0.1, 1.55, 0.7) },
  ]);
  const fore = make(FOREARM, [[0, 1.5], [2, 1.8], [5, 1.3], [8.6, 0.9]], [[0, 1.6], [2, 1.9], [5, 1.4], [8.6, 0.95]], 0.6, 0.6, () => [
    { m: "forearms", d: lens(0.5, 6.6, 0.1, 1.4, 0.7) },
  ]);
  const hand = make(HAND, [[0, 0.8], [1.3, 1.0], [2.4, 0.7]], [[0, 0.9], [1.3, 1.1], [2.4, 0.8]], 0.4, 0.9, () => []);
  const thigh = make(THIGH, [[0, 2.7], [2, 3.0], [5, 2.4], [9, 1.9], [11.5, 1.8]], [[0, 3.2], [3, 3.3], [7, 2.8], [11.5, 2.0]], 0.4, 0.7, (s) => [
    back ? { m: "hamstrings", d: lens(1.8, 10.7, 0.2, 2.0, 0.7) } : { m: "quads", d: lens(1.2, 11.2, 0.5, 2.2, 0.7) },
    { m: "adductors", d: edge(s, -1, 0.2, 6.6, 0.75) },
    { m: "abductors", d: edge(s, 1, -0.6, 3.4, 0.6) },
  ]);
  const shin = make(
    SHIN, [[0, 1.9], [3, 2.3], [7, 1.5], [11, 1.05]], [[0, 2.0], [3, 2.2], [7, 1.4], [11, 1.05]], 0.6, 0.5,
    (s) => (back ? [{ m: "calves", d: lens(0.8, 8.3, 0, 1.9, 0.6) }] : [{ m: "calves", d: edge(s, -1, 1.0, 7.6, 0.6) }]),
    () => (back ? ["M1.2 0L7.6 0"] : []),
  );
  const foot: PartArt = { len: 2.6, outline: smooth([[-0.4, -1.0], [1.6, -1.25], [2.6, -0.8], [2.7, 1.2], [1.6, 1.55], [-0.4, 1.1]]), muscles: [], lines: [] };
  return { head: HEAD, torso, upper, fore, hand, thigh, shin, foot };
}

export const BODY: Record<View, Record<PartId, PartArt>> = { side: sideArt(), front: frontBackArt(false), back: frontBackArt(true) };
