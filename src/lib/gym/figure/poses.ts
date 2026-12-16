import type { View } from "./body";

/**
 * Posturas dos bonecos da Academia (Onda 38): cada pose tem a vista e dois quadros, início e pico.
 * Quadro de 64 × 64. Ângulos em graus na tela: 0 = direita, 90 = para baixo, -90 = para cima.
 * Perfil: em pé o corpo olha para a direita; deitado de costas, a cabeça fica à esquerda.
 * Frente e costas: os ângulos são do membro do lado esquerdo da tela; o outro lado é o espelho
 * (ou armFar / legFar, também escritos como se fossem do lado esquerdo).
 */

export type Pt = [number, number];
/** [ângulo do segmento de cima, ângulo do de baixo] (braço: braço e antebraço; perna: coxa e canela) */
export type Limb = [number, number];

export type Prim =
  | { l: [number, number, number, number]; w?: number } // linha
  | { r: [number, number, number, number]; rx?: number } // retângulo cheio
  | { c: [number, number, number] }; // círculo vazado

export type Load = "hands" | "shoulders" | "hips" | "none";

export interface Frame {
  hip: Pt;
  /** ângulo do quadril para o pescoço */
  torso: number;
  arm: Limb;
  armFar?: Limb;
  leg: Limb;
  legFar?: Limb;
  /** ângulo do pé (padrão no perfil: canela - 90) */
  foot?: number;
  footFar?: number;
  /** encurta a coxa (coxa apontando para a câmera) */
  thighK?: number;
  /** encurta o braço (braço apontando para a câmera) */
  armK?: number;
  /** ombros sobem (encolhimento), em unidades */
  shrug?: number;
}

export interface PoseDef {
  view: View;
  start: Frame;
  peak: Frame;
  /** de bruços: a frente do corpo fica para baixo */
  flip?: boolean;
  /** onde vai a carga (barra, halter, kettlebell, anilha) */
  load: Load;
  /** roldana da polia, quando o exercício é na polia */
  cable?: Pt;
  /** frente/costas: polia dos dois lados (crossover) */
  cables2?: boolean;
  /** cenário sempre desenhado (banco, chão, apoio) */
  scene?: Prim[];
  /** estrutura desenhada quando é máquina, Smith ou polia */
  machine?: Prim[];
  /** mantém parado durante a animação o pé (no chão) ou a mão (na barra, no banco) */
  anchor?: "foot" | "hand";
  /** frente/costas: barra ligando as duas mãos */
  bar?: boolean;
  /** visto de cima, sem as pernas (tronco inclinado para a frente) */
  noLegs?: boolean;
}

const FLOOR = (y = 59): Prim => ({ l: [4, y, 60, y], w: 1.4 });
const BENCH = (x1: number, x2: number, y: number): Prim[] => [
  { r: [x1, y, x2 - x1, 3.2], rx: 1.4 },
  { l: [x1 + 3, y + 3, x1 + 3, 59], w: 1.6 },
  { l: [x2 - 3, y + 3, x2 - 3, 59], w: 1.6 },
];
const SEAT = (x: number, y: number, back = true): Prim[] => [
  { r: [x - 6, y + 2.5, 14, 3], rx: 1.4 },
  { l: [x + 1, y + 5.5, x + 1, 59], w: 1.6 },
  ...(back ? [{ l: [x - 6, y + 3, x - 9, y - 16], w: 2.6 } as Prim] : []),
];
/** assento visto de frente ou de costas */
const SEAT_FRONT = (x: number, y: number): Prim[] => [
  { r: [x - 10, y + 1.5, 20, 2.6], rx: 1.2 },
  { l: [x, y + 4, x, 59], w: 1.6 },
];
const BAR_TOP: Prim[] = [{ l: [12, 7, 52, 7], w: 2.2 }, { l: [14, 7, 14, 3], w: 1.6 }, { l: [50, 7, 50, 3], w: 1.6 }];

type FrameBase = Omit<Frame, "arm" | "leg"> & { arm?: Limb; leg?: Limb };
type Common = Omit<PoseDef, "start" | "peak">;

/** pose com início e pico a partir de uma base comum */
function move(common: Common, base: FrameBase, start: Partial<Frame>, peak: Partial<Frame>): PoseDef {
  const def: Pick<Frame, "arm" | "leg"> = { arm: [92, 90], leg: [90, 90] };
  return { ...common, start: { ...def, ...base, ...start }, peak: { ...def, ...base, ...peak } };
}
/** pose parada (etapa 2: ainda sem movimento pesquisado) */
function still(common: Common, frame: Frame): PoseDef {
  return { ...common, start: frame, peak: frame };
}

// Em pé de referência: quadril (30, 34), tronco para cima.
const STAND: Omit<Frame, "arm"> = { hip: [30, 34], torso: -90, leg: [90, 90], foot: 0 };
const STAND_FRONT: Omit<Frame, "arm"> = { hip: [32, 34], torso: -90, leg: [93, 91] };
const SIT_FRONT: Omit<Frame, "arm"> = { hip: [32, 42], torso: -90, leg: [96, 90], thighK: 0.35 };
const LYING: Omit<Frame, "arm"> = { hip: [40, 40], torso: 180, leg: [18, 90] };
const side = (extra: Partial<Common> = {}): Common => ({ view: "side", load: "hands", ...extra });
const standing = (extra: Partial<Common> = {}): Common => side({ anchor: "foot", scene: [FLOOR()], ...extra });

export const POSES = {
  // ---------- bíceps ----------
  curl: move(standing(), STAND, { arm: [92, 92], armFar: [88, 88] }, { arm: [94, -58], armFar: [90, -50] }),
  curl_cable: move(standing({ cable: [40, 58] }), STAND, { arm: [92, 92], armFar: [88, 88] }, { arm: [94, -58], armFar: [90, -50] }),
  curl_reverse: move(standing(), STAND, { arm: [92, 92], armFar: [88, 88] }, { arm: [96, -40], armFar: [92, -34] }),
  curl_hammer: move(standing({ cable: [40, 58] }), STAND, { arm: [92, 92], armFar: [88, 88] }, { arm: [96, -52], armFar: [88, 88] }),
  curl_zottman: move(standing(), STAND, { arm: [92, 92], armFar: [88, 88] }, { arm: [94, -60], armFar: [90, -54] }),
  curl_drag: move(standing(), STAND, { arm: [95, 92], armFar: [92, 90] }, { arm: [118, -28], armFar: [114, -24] }),
  curl_bayesian: move(
    standing({ cable: [7, 52] }),
    { ...STAND, torso: -86, leg: [78, 96], legFar: [104, 90], footFar: 0 },
    { arm: [122, 126], armFar: [96, 96] },
    { arm: [116, -32], armFar: [96, 96] },
  ),
  curl_incline: move(
    side({ scene: [{ l: [40, 49, 21, 27], w: 3.2 }, { r: [30, 48.5, 14, 3], rx: 1.4 }, { l: [36, 51, 36, 59], w: 1.6 }, { l: [25, 33, 25, 59], w: 1.6 }, FLOOR()] }),
    { hip: [36, 46], torso: -130, leg: [6, 92], foot: 0 },
    { arm: [94, 94], armFar: [90, 90] },
    { arm: [94, -62], armFar: [90, -56] },
  ),
  curl_concentration: move(
    side({ cable: [44, 58], scene: [{ r: [16, 48.5, 18, 3], rx: 1.4 }, { l: [25, 51.5, 25, 59], w: 1.6 }, FLOOR()] }),
    { hip: [26, 46], torso: -55, leg: [2, 92], legFar: [8, 96], foot: 0, armFar: [70, 20] },
    { arm: [76, 100] },
    { arm: [76, -40] },
  ),
  curl_preacher: move(
    side({ scene: [...SEAT(24, 40, false), { l: [27, 25, 37, 36], w: 3 }, { l: [33, 36, 33, 59], w: 1.6 }] }),
    { hip: [24, 40], torso: -92, leg: [4, 90], foot: 0 },
    { arm: [50, 58] },
    { arm: [50, -48] },
  ),
  curl_spider: move(
    side({ scene: [{ l: [24, 47, 39, 28], w: 3.2 }, { l: [30, 41, 30, 59], w: 1.6 }, FLOOR()] }),
    { hip: [22, 38], torso: -42, leg: [108, 102], foot: 10 },
    { arm: [90, 90], armFar: [86, 86] },
    { arm: [90, -62], armFar: [86, -56] },
  ),

  // ---------- tríceps ----------
  pushdown: move(standing({ cable: [41, 5] }), { ...STAND, torso: -82 }, { arm: [96, -36], armFar: [93, -30] }, { arm: [93, 89], armFar: [90, 86] }),
  triceps_overhead: move(standing({ cable: [12, 52] }), STAND, { arm: [-100, 115], armFar: [-96, 120] }, { arm: [-96, -92], armFar: [-92, -88] }),
  skullcrusher: move(side({ scene: BENCH(10, 46, 42) }), LYING, { arm: [-100, -92], armFar: [-96, -90] }, { arm: [-102, 150], armFar: [-98, 145] }),
  jm_press: move(side({ scene: BENCH(10, 46, 42) }), LYING, { arm: [-92, -90], armFar: [-88, -88] }, { arm: [-60, 160], armFar: [-56, 156] }),
  tate_press: move(side({ scene: BENCH(10, 46, 42) }), LYING, { arm: [-90, -90], armFar: [-86, -88] }, { arm: [-84, 96], armFar: [-80, 92] }),
  dip_bench: move(
    side({ anchor: "hand", scene: [...BENCH(12, 28, 44), FLOOR()] }),
    { hip: [27, 40], torso: -86, leg: [24, 68], foot: -20 },
    { arm: [97, 97], armFar: [95, 95] },
    { hip: [27, 47], arm: [140, 70], armFar: [136, 72], leg: [6, 78] },
  ),
  dip: move(
    side({ anchor: "hand", scene: [{ l: [22, 43, 44, 43], w: 2.2 }, { l: [40, 43, 40, 59], w: 1.6 }, FLOOR()] }),
    { hip: [30, 38], torso: -86, leg: [100, 150], legFar: [96, 145] },
    { arm: [94, 94], armFar: [92, 92] },
    { hip: [30, 44], arm: [128, 40], armFar: [124, 44] },
  ),
  dip_chest: move(
    side({ anchor: "hand", scene: [{ l: [22, 43, 46, 43], w: 2.2 }, { l: [42, 43, 42, 59], w: 1.6 }, FLOOR()] }),
    { hip: [28, 38], torso: -64, leg: [110, 150], legFar: [104, 145] },
    { arm: [100, 100], armFar: [98, 98] },
    { hip: [28, 44], torso: -58, arm: [140, 50], armFar: [136, 54] },
  ),
  kickback_arm: move(
    standing({ cable: [56, 40] }),
    { hip: [24, 36], torso: -25, leg: [80, 95], legFar: [100, 88], foot: 0, footFar: 0, armFar: [100, 95] },
    { arm: [160, 95] },
    { arm: [162, 170] },
  ),

  // ---------- peito ----------
  press_lying: move(side({ scene: BENCH(10, 46, 42), machine: [{ l: [12, 8, 12, 59], w: 2 }] }), LYING, { arm: [22, -90], armFar: [26, -88] }, { arm: [-84, -88], armFar: [-88, -90] }),
  press_incline: move(
    side({ scene: [{ l: [42, 47, 14, 31], w: 3.2 }, { l: [40, 47, 40, 59], w: 1.6 }, { l: [20, 35, 20, 59], w: 1.6 }], machine: [{ l: [10, 6, 10, 59], w: 2 }] }),
    { hip: [40, 44], torso: -150, leg: [12, 95] },
    { arm: [52, -88], armFar: [56, -86] },
    { arm: [-60, -64], armFar: [-64, -66] },
  ),
  press_decline: move(
    side({ scene: [{ l: [42, 38.5, 8, 47.5], w: 3.2 }, { l: [14, 47, 14, 59], w: 1.6 }, { l: [38, 40, 38, 59], w: 1.6 }], machine: [{ l: [10, 6, 10, 59], w: 2 }] }),
    { hip: [38, 36], torso: 165, leg: [30, 100] },
    { arm: [10, -92], armFar: [14, -90] },
    { arm: [-95, -92], armFar: [-99, -90] },
  ),
  press_seated: move(
    side({ load: "none", scene: SEAT(24, 40), machine: [{ l: [44, 12, 44, 59], w: 2 }, { l: [44, 24, 40, 24], w: 2 }] }),
    { hip: [24, 40], torso: -92, leg: [2, 90], foot: 0 },
    { arm: [118, -12], armFar: [114, -8] },
    { arm: [-6, -2], armFar: [-2, 0] },
  ),
  svend_press: move(standing(), STAND, { arm: [110, -20], armFar: [106, -16] }, { arm: [-2, -2], armFar: [2, 0] }),
  fly_lying: move(
    { view: "front", load: "hands", scene: [{ r: [14, 28, 34, 8], rx: 2 }] },
    { hip: [42, 32], torso: 180, leg: [2, 2] },
    { arm: [100, 96] },
    { arm: [86, 86], armK: 0.3 },
  ),
  pec_deck: move(
    { view: "front", load: "none", scene: SEAT_FRONT(32, 42) },
    SIT_FRONT,
    { arm: [178, -92] },
    { arm: [8, -88], armK: 0.55 },
  ),
  crossover: move(
    { view: "front", load: "hands", anchor: "foot", cable: [5, 5], cables2: true, scene: [FLOOR()] },
    STAND_FRONT,
    { arm: [-158, -168] },
    { arm: [64, 28] },
  ),
  crossover_mid: move(
    { view: "front", load: "hands", anchor: "foot", cable: [4, 28], cables2: true, scene: [FLOOR()] },
    STAND_FRONT,
    { arm: [176, 178] },
    { arm: [30, -4] },
  ),
  crossover_low: move(
    { view: "front", load: "hands", anchor: "foot", cable: [5, 57], cables2: true, scene: [FLOOR()] },
    STAND_FRONT,
    { arm: [140, 150] },
    { arm: [-40, -64] },
  ),
  pushup: move(
    side({ load: "none", anchor: "hand", scene: [FLOOR(60)] }),
    { hip: [28, 44], torso: -17, leg: [164, 164], foot: 100 },
    { arm: [91, 89], armFar: [95, 85] },
    { hip: [28, 49], torso: -10, leg: [170, 170], arm: [140, 52], armFar: [136, 56] },
  ),
  pushup_decline: move(
    side({ load: "none", anchor: "hand", scene: [...BENCH(2, 14, 46), FLOOR(60)] }),
    { hip: [28, 42], torso: -2, leg: [180, 180], foot: 90 },
    { arm: [92, 90], armFar: [94, 88] },
    { hip: [28, 47], torso: 6, leg: [184, 184], arm: [140, 54], armFar: [136, 58] },
  ),
  pushup_incline: move(
    side({ load: "none", anchor: "hand", scene: [...BENCH(40, 56, 46), FLOOR()] }),
    { hip: [26, 38], torso: -38, leg: [140, 140], foot: 60 },
    { arm: [88, 86], armFar: [92, 88] },
    { hip: [26, 43], torso: -32, leg: [146, 146], arm: [138, 46], armFar: [134, 50] },
  ),
  pushup_knees: move(
    side({ load: "none", anchor: "hand", scene: [FLOOR(60)] }),
    { hip: [28, 46], torso: -24, leg: [150, 182], foot: 182 },
    { arm: [92, 90], armFar: [94, 88] },
    { hip: [28, 50], torso: -16, leg: [156, 182], arm: [140, 52], armFar: [136, 56] },
  ),
  pike_pushup: move(
    side({ load: "none", anchor: "hand", scene: [FLOOR(60)] }),
    { hip: [32, 32], torso: 50, leg: [120, 120], foot: 100 },
    { arm: [50, 50], armFar: [54, 54] },
    { hip: [32, 34], torso: 66, arm: [10, 100], armFar: [14, 98] },
  ),
  handstand_pushup: move(
    side({ load: "none", anchor: "hand", scene: [{ r: [4, 2, 3, 57] }, FLOOR(60)] }),
    { hip: [18, 18], torso: 90, leg: [-88, -88], foot: 0 },
    { arm: [90, 90], armFar: [92, 92] },
    { hip: [18, 23], arm: [140, 50], armFar: [136, 54] },
  ),

  // ---------- costas ----------
  row_bent: move(
    standing(),
    { hip: [24, 36], torso: -32, leg: [78, 102], legFar: [84, 96], foot: 0, footFar: 0 },
    { arm: [90, 90], armFar: [88, 88] },
    { arm: [125, 70], armFar: [118, 75] },
  ),
  row_tbar: move(
    standing({ scene: [FLOOR(), { l: [6, 58, 14, 56], w: 2 }] }),
    { hip: [24, 36], torso: -42, leg: [70, 106], legFar: [80, 100], foot: 0, footFar: 0 },
    { arm: [92, 92], armFar: [90, 90] },
    { arm: [122, 58], armFar: [118, 62] },
  ),
  row_one_arm: move(
    side({ anchor: "foot", scene: [{ r: [8, 48, 34, 3], rx: 1.4 }, { l: [12, 51, 12, 59], w: 1.6 }, { l: [38, 51, 38, 59], w: 1.6 }, FLOOR()] }),
    { hip: [22, 37], torso: -8, leg: [96, 88], legFar: [84, 180], foot: 0, footFar: 180, armFar: [88, 92] },
    { arm: [90, 90] },
    { arm: [138, 62] },
  ),
  row_renegade: move(
    side({ anchor: "foot", scene: [FLOOR(60)] }),
    { hip: [28, 44], torso: -17, leg: [164, 164], foot: 100, armFar: [91, 89] },
    { arm: [91, 89] },
    { arm: [150, 58] },
  ),
  row_seated: move(
    side({ cable: [60, 44], scene: [{ r: [12, 46.5, 16, 3], rx: 1.4 }, { l: [20, 49.5, 20, 59], w: 1.6 }, { l: [44, 36, 44, 52], w: 2.6 }] }),
    { hip: [20, 44], torso: -96, leg: [-4, 12], foot: -70 },
    { torso: -76, arm: [2, 2], armFar: [4, 4] },
    { arm: [150, 12], armFar: [146, 16] },
  ),
  row_machine: move(
    side({ load: "none", scene: [...SEAT(22, 42, false), { l: [36, 22, 36, 40], w: 3 }], machine: [{ l: [48, 10, 48, 59], w: 2 }, { l: [48, 28, 42, 30], w: 2 }] }),
    { hip: [22, 42], torso: -86, leg: [8, 90], foot: 0 },
    { arm: [2, 0], armFar: [4, 2] },
    { arm: [160, 10], armFar: [155, 14] },
  ),
  row_inverted: move(
    side({ load: "none", anchor: "hand", scene: [{ l: [8, 16, 34, 16], w: 2.2 }, FLOOR(54)] }),
    { hip: [32, 46], torso: -158, leg: [10, 12], foot: -70 },
    { arm: [-78, -78], armFar: [-82, -82] },
    { hip: [32, 42], torso: -150, arm: [-30, -112], armFar: [-34, -108] },
  ),
  pulldown: move(
    { view: "back", load: "hands", bar: true, scene: [...SEAT_FRONT(32, 41), FLOOR()] },
    { hip: [32, 41], torso: -90, leg: [94, 90], thighK: 0.35 },
    { arm: [-104, -98] },
    { arm: [128, -82] },
  ),
  pullup: move(
    { view: "back", load: "none", anchor: "hand", scene: BAR_TOP },
    { hip: [32, 40], torso: -90, leg: [96, 104] },
    { hip: [32, 46], arm: [-104, -98] },
    { hip: [32, 30], arm: [128, -82], leg: [100, 130] },
  ),
  straight_arm_pulldown: move(standing({ cable: [50, 6] }), { ...STAND, torso: -76 }, { arm: [-58, -60], armFar: [-62, -64] }, { arm: [92, 94], armFar: [90, 92] }),
  pullover: move(side({ scene: BENCH(14, 46, 42) }), LYING, { arm: [-82, -86], armFar: [-86, -88] }, { arm: [-162, -166], armFar: [-166, -170] }),
  shrug: move({ view: "front", load: "hands", anchor: "foot", scene: [FLOOR()] }, STAND_FRONT, { arm: [93, 91] }, { arm: [93, 91], shrug: 1.8 }),

  // ---------- ombros ----------
  ohp: move(
    { view: "front", load: "hands", scene: SEAT_FRONT(32, 42), machine: [{ l: [10, 4, 10, 59], w: 2 }, { l: [54, 4, 54, 59], w: 2 }] },
    SIT_FRONT,
    { arm: [162, -88] },
    { arm: [-108, -96] },
  ),
  ohp_standing: move({ view: "front", load: "hands", anchor: "foot", scene: [FLOOR()] }, STAND_FRONT, { arm: [162, -88] }, { arm: [-108, -96] }),
  arnold: move({ view: "front", load: "hands", scene: SEAT_FRONT(32, 42) }, SIT_FRONT, { arm: [96, -88], armK: 0.6 }, { arm: [-108, -96] }),
  landmine_press: move(
    standing(),
    { ...STAND, leg: [78, 96], legFar: [104, 90], footFar: 0 },
    { arm: [112, -62], armFar: [92, 90] },
    { arm: [-32, -30], armFar: [92, 90] },
  ),
  lateral_raise: move({ view: "front", load: "hands", anchor: "foot", cable: [58, 56], scene: [FLOOR()] }, STAND_FRONT, { arm: [96, 94] }, { arm: [176, 178] }),
  lateral_raise_seated: move({ view: "front", load: "hands", scene: SEAT_FRONT(32, 42) }, SIT_FRONT, { arm: [96, 94] }, { arm: [176, 178] }),
  lateral_raise_lying: move(
    { view: "front", load: "hands", scene: [{ r: [12, 37, 40, 3.2], rx: 1.4 }, { l: [16, 40, 16, 59], w: 1.6 }, { l: [48, 40, 48, 59], w: 1.6 }] },
    { hip: [41, 32], torso: 180, leg: [0, 0], legFar: [2, 2], arm: [176, -150] },
    { armFar: [6, 4] },
    { armFar: [90, 92] },
  ),
  lateral_raise_incline: move(
    side({ scene: [{ l: [38, 50, 24, 30], w: 3.2 }, { l: [36, 52, 36, 59], w: 1.6 }, FLOOR()] }),
    { hip: [34, 46], torso: -124, leg: [12, 90], foot: 0 },
    { arm: [100, 98], armFar: [96, 96] },
    { arm: [2, 4], armFar: [96, 96] },
  ),
  front_raise: move(standing({ cable: [26, 58] }), STAND, { arm: [84, 84], armFar: [88, 88] }, { arm: [-2, -6], armFar: [12, 8] }),
  upright_row: move({ view: "front", load: "hands", anchor: "foot", bar: true, scene: [FLOOR()] }, STAND_FRONT, { arm: [80, 82] }, { arm: [-158, 34] }),
  reverse_fly: move({ view: "back", load: "hands", noLegs: true }, { hip: [32, 44], torso: -90, leg: [90, 90] }, { arm: [92, 92], armK: 0.35 }, { arm: [174, 170] }),
  reverse_pec_deck: move({ view: "back", load: "none", scene: SEAT_FRONT(32, 42) }, SIT_FRONT, { arm: [88, 88], armK: 0.35 }, { arm: [178, 176] }),
  face_pull: move(standing({ cable: [60, 14] }), STAND, { arm: [-14, -14], armFar: [-10, -10] }, { arm: [-172, -30], armFar: [-168, -36] }),

  // ---------- pernas ----------
  squat: move(
    standing({ load: "shoulders", machine: [{ l: [14, 4, 14, 59], w: 2 }] }),
    STAND,
    { arm: [118, -72], armFar: [114, -76] },
    { hip: [23, 44], torso: -58, leg: [10, 112], arm: [130, -40], armFar: [126, -44] },
  ),
  squat_front: move(standing(), STAND, { arm: [10, -170], armFar: [14, -166] }, { hip: [24, 44], torso: -70, leg: [12, 110], arm: [30, -150], armFar: [34, -146] }),
  squat_goblet: move(standing(), STAND, { arm: [80, -60], armFar: [84, -56] }, { hip: [24, 45], torso: -66, leg: [8, 112], arm: [96, -36], armFar: [100, -32] }),
  squat_sumo: move({ view: "front", load: "hands", anchor: "foot", scene: [FLOOR()] }, { ...STAND_FRONT, arm: [82, 82] }, { leg: [110, 98] }, { leg: [150, 96], arm: [80, 80] }),
  pistol: move(
    standing({ load: "none" }),
    { ...STAND, arm: [-2, -2], armFar: [2, 2] },
    { legFar: [20, 20] },
    { hip: [24, 50], torso: -62, leg: [-4, 104], legFar: [-12, -6], footFar: -90 },
  ),
  sissy: move(standing({ load: "none" }), { ...STAND, arm: [-2, -2], armFar: [2, 2] }, {}, { torso: -128, leg: [52, 122], foot: 40 }),
  hack_squat: move(
    standing({ load: "none", machine: [{ l: [22, 8, 34, 56], w: 3 }, { l: [40, 59, 56, 54], w: 2 }] }),
    { ...STAND, torso: -104, arm: [62, -100] },
    { leg: [86, 96] },
    { hip: [32, 44], leg: [-10, 115] },
  ),
  leg_press: move(
    side({ load: "none", scene: [{ l: [34, 50, 11, 37], w: 3.2 }, { l: [18, 42, 18, 59], w: 1.6 }], machine: [{ l: [40, 58, 62, 26], w: 1.4 }] }),
    { hip: [31, 47], torso: -150, arm: [70, 40], leg: [-40, 6], legFar: [-36, 10] },
    { leg: [-28, -30], legFar: [-26, -28], foot: -118 },
    { foot: -84 },
  ),
  leg_press_horizontal: move(
    side({ load: "none", scene: [...SEAT(22, 44)], machine: [{ l: [54, 30, 54, 54], w: 3 }] }),
    { hip: [22, 44], torso: -100, arm: [80, 10], leg: [-2, -2], foot: -92 },
    {},
    { leg: [-42, 32], foot: -100 },
  ),
  leg_press_vertical: move(
    side({ load: "none", scene: BENCH(10, 50, 52), machine: [{ l: [36, 4, 60, 4], w: 3 }] }),
    { hip: [40, 50], torso: 180, arm: [10, 0], leg: [-88, -88], foot: 2 },
    {},
    { leg: [-128, -44], foot: -10 },
  ),
  lunge: move(
    standing(),
    STAND,
    { leg: [86, 92], legFar: [96, 90], footFar: 0 },
    { hip: [30, 41], leg: [14, 92], legFar: [116, 172], footFar: 100 },
  ),
  bulgarian: move(
    side({ anchor: "foot", scene: [...BENCH(4, 16, 44), FLOOR()] }),
    { ...STAND, legFar: [120, 150], footFar: 180 },
    { leg: [86, 94] },
    { hip: [28, 42], torso: -80, leg: [18, 98], legFar: [104, 170] },
  ),
  lunge_lateral: move({ view: "front", load: "hands", anchor: "foot", scene: [FLOOR()] }, { ...STAND_FRONT, arm: [80, 80] }, { leg: [112, 96], legFar: [112, 96] }, { leg: [150, 98], legFar: [64, 64] }),
  lunge_cross: move({ view: "front", load: "hands", anchor: "foot", scene: [FLOOR()] }, STAND_FRONT, { leg: [93, 91], legFar: [87, 89] }, { leg: [120, 96], legFar: [70, 140] }),
  leg_extension: move(
    side({ load: "none", scene: SEAT(24, 40), machine: [{ c: [46, 43, 2.4] }] }),
    { hip: [24, 40], torso: -96, arm: [96, 30], foot: -70 },
    { leg: [2, 92], legFar: [4, 94], foot: 0 },
    { leg: [2, 12], legFar: [4, 18] },
  ),
  leg_curl_lying: move(
    side({ load: "none", flip: true, scene: BENCH(10, 50, 43), machine: [{ c: [52, 24, 2.4] }] }),
    { hip: [36, 40], torso: 180, arm: [100, 165], foot: 30 },
    { leg: [0, 2], legFar: [2, 4] },
    { leg: [0, -58], legFar: [2, -48] },
  ),
  leg_curl_seated: move(
    side({ load: "none", scene: SEAT(24, 40), machine: [{ c: [40, 36, 2.4] }] }),
    { hip: [24, 40], torso: -98, arm: [94, 26] },
    { leg: [2, 12], legFar: [4, 18], foot: -70 },
    { leg: [2, 124], legFar: [4, 118] },
  ),
  leg_curl_standing: move(
    side({ load: "none", scene: [FLOOR()], machine: [{ l: [44, 14, 44, 59], w: 2 }] }),
    { ...STAND, torso: -84, arm: [30, 60], legFar: [90, 90], footFar: 0 },
    { leg: [92, 92] },
    { leg: [96, 196] },
  ),
  leg_curl_ball: move(
    side({ load: "none", scene: [{ c: [53, 53, 5] }, FLOOR()] }),
    { hip: [34, 50], torso: 175, arm: [10, 8], foot: -40 },
    { leg: [6, 6] },
    { hip: [32, 44], torso: 165, leg: [-40, 52] },
  ),
  deadlift: move(
    standing(),
    STAND,
    { hip: [24, 44], torso: -38, leg: [8, 108], arm: [94, 92], armFar: [90, 90] },
    { arm: [92, 90], armFar: [88, 88] },
  ),
  deadlift_sumo: move({ view: "front", load: "hands", anchor: "foot", bar: true, scene: [FLOOR()] }, { ...STAND_FRONT, arm: [86, 88] }, { leg: [146, 100], arm: [84, 88] }, { leg: [108, 98] }),
  rdl: move(standing(), STAND, { arm: [88, 88], armFar: [86, 86] }, { hip: [22, 34], torso: -32, leg: [72, 98], arm: [86, 88], armFar: [84, 86] }),
  rdl_single: move(
    standing(),
    { ...STAND, footFar: 0 },
    { arm: [88, 88], armFar: [86, 86], legFar: [96, 92] },
    { hip: [24, 36], torso: -10, leg: [82, 94], legFar: [170, 172], footFar: 260, arm: [92, 92], armFar: [88, 88] },
  ),
  swing: move(
    standing(),
    STAND,
    { hip: [24, 40], torso: -40, leg: [40, 104], arm: [100, 120], armFar: [96, 116] },
    { arm: [-2, -2], armFar: [2, 2] },
  ),
  pull_through: move(standing({ cable: [6, 56] }), STAND, { hip: [24, 40], torso: -40, leg: [40, 104], arm: [104, 118], armFar: [100, 114] }, { arm: [86, 70], armFar: [84, 72] }),
  calf_raise: move(
    side({ scene: [{ r: [30, 54, 14, 5], rx: 1 }, FLOOR(59)], machine: [{ l: [24, 16, 36, 16], w: 3 }] }),
    { hip: [30, 33], torso: -90, leg: [90, 90], arm: [92, 90], armFar: [88, 88] },
    { foot: -14, hip: [30, 35] },
    { foot: 50, hip: [30, 31] },
  ),
  calf_seated: move(
    side({ load: "hips", scene: [...SEAT(22, 40, false), FLOOR()] }),
    { hip: [22, 40], torso: -92, arm: [70, 10], leg: [2, 90] },
    { foot: -12 },
    { leg: [-4, 92], foot: 40 },
  ),
  calf_leg_press: move(
    side({ load: "none", scene: [{ l: [34, 50, 11, 37], w: 3.2 }, { l: [18, 42, 18, 59], w: 1.6 }] }),
    { hip: [31, 47], torso: -150, arm: [70, 40], leg: [-28, -30], legFar: [-26, -28] },
    { foot: -130 },
    { foot: -88 },
  ),
  calf_donkey: move(
    side({ load: "none", scene: [{ r: [30, 54, 14, 5], rx: 1 }, { l: [48, 30, 48, 59], w: 2 }, FLOOR()] }),
    { hip: [30, 33], torso: -4, arm: [90, 90], armFar: [88, 88], leg: [90, 90] },
    { foot: -14, hip: [30, 35] },
    { foot: 50, hip: [30, 31] },
  ),
  tibialis: move(
    side({ load: "none", scene: [{ l: [20, 6, 20, 59], w: 2 }, FLOOR()] }),
    { hip: [24, 34], torso: -86, arm: [92, 90], armFar: [88, 88], leg: [80, 90] },
    { foot: 0 },
    { foot: -38 },
  ),

  // ---------- abdômen ----------
  crunch: move(
    side({ load: "none", scene: [FLOOR(57)] }),
    { hip: [38, 52], torso: -176, leg: [-58, 62], legFar: [-54, 66] },
    { arm: [-150, 140] },
    { torso: -150, arm: [-118, 150] },
  ),
  crunch_oblique: move(
    side({ load: "none", scene: [FLOOR(57)] }),
    { hip: [38, 52], torso: -176, leg: [-58, 62], legFar: [-54, 66] },
    { arm: [-150, 140] },
    { torso: -146, arm: [-70, 172], legFar: [-84, 10] },
  ),
  crunch_cable: move(
    side({ load: "none", cable: [50, 4], scene: [FLOOR(58)] }),
    { hip: [22, 36], torso: -70, leg: [92, 180], legFar: [96, 180], foot: 180, arm: [-60, -150] },
    {},
    { torso: 38, arm: [62, -84] },
  ),
  rower_crunch: move(
    side({ load: "none", scene: [FLOOR(59)] }),
    { hip: [30, 55.5], torso: -158 },
    { leg: [-6, -4], foot: -94, arm: [-172, -172] },
    { torso: -112, leg: [-52, 58], foot: -32, arm: [-8, -14] },
  ),
  leg_raise: move(
    side({ load: "none", scene: [FLOOR(59)] }),
    { hip: [36, 55.5], torso: 180, arm: [4, 2] },
    { leg: [-2, -2], foot: -92 },
    { leg: [-86, -86], foot: -176 },
  ),
  hanging_raise: move(
    side({ load: "none", scene: [{ l: [16, 6, 44, 6], w: 2.2 }] }),
    { hip: [30, 40], torso: -90, arm: [-84, -96], armFar: [-88, -94] },
    { leg: [92, 92], legFar: [90, 90] },
    { leg: [-8, 70], legFar: [-4, 76] },
  ),
  dragon_flag: move(
    side({ load: "none", anchor: "hand", scene: BENCH(4, 40, 50) }),
    { hip: [36, 46], torso: 180, arm: [-178, 176] },
    { leg: [0, 0], foot: -90 },
    { torso: 146, leg: [-34, -34], foot: -124 },
  ),
  russian_twist: move(
    { view: "front", load: "hands", scene: [FLOOR(59)] },
    { hip: [32, 48], torso: -90, leg: [118, 70], thighK: 0.5 },
    { arm: [150, 160], armFar: [20, 10] },
    { arm: [30, 20], armFar: [160, 150] },
  ),
  woodchop: move(
    { view: "front", load: "hands", anchor: "foot", cable: [6, 6], scene: [FLOOR()] },
    STAND_FRONT,
    { arm: [-148, -150], armFar: [-22, -20] },
    { arm: [40, 44], armFar: [132, 128] },
  ),
  woodchop_low: move(
    { view: "front", load: "hands", anchor: "foot", cable: [6, 56], scene: [FLOOR()] },
    STAND_FRONT,
    { arm: [146, 150], armFar: [24, 20] },
    { arm: [-34, -38], armFar: [-146, -142] },
  ),
  pallof: move(
    { view: "front", load: "hands", anchor: "foot", cable: [4, 30], scene: [FLOOR()] },
    STAND_FRONT,
    { arm: [104, -70] },
    { arm: [70, 70], armK: 0.35 },
  ),
  landmine_rotation: move(
    { view: "front", load: "hands", anchor: "foot", scene: [FLOOR()] },
    STAND_FRONT,
    { arm: [-122, -120], armFar: [-68, -70] },
    { arm: [-58, -60], armFar: [-112, -110] },
  ),
  plank: still(side({ load: "none", scene: [FLOOR(58)] }), { hip: [30, 46], torso: -10, arm: [92, 0], armFar: [96, 4], leg: [170, 170], foot: 100 }),
  mountain_climber: move(
    side({ load: "none", anchor: "hand", scene: [FLOOR(60)] }),
    { hip: [28, 44], torso: -17, arm: [91, 89], armFar: [95, 85], legFar: [164, 164], foot: 100, footFar: 100 },
    { leg: [164, 164] },
    { leg: [70, 150], foot: 130 },
  ),
  ab_wheel: move(
    side({ load: "none", anchor: "foot", scene: [FLOOR()] }),
    { hip: [28, 42], torso: -40, leg: [100, 180], legFar: [96, 180], foot: 180, footFar: 180 },
    { arm: [90, 90], armFar: [88, 88] },
    { hip: [26, 48], torso: -6, leg: [160, 180], legFar: [158, 180], arm: [-6, -6], armFar: [-2, -2] },
  ),

  // ---------- etapa 2 (paradas, como antes) ----------
  stand: still(standing(), { ...STAND, arm: [92, 90], armFar: [88, 88] }),
  carry: still(standing(), { ...STAND, arm: [92, 90], armFar: [88, 88] }),
  wrist_curl: still(side({ scene: SEAT(22, 40, false) }), { hip: [22, 40], torso: -78, arm: [74, -6], armFar: [78, -2], leg: [2, 90] }),
  good_morning: still(standing({ load: "shoulders" }), { hip: [24, 33], torso: -14, arm: [-120, 150], leg: [86, 94], legFar: [90, 90], foot: 0 }),
  hip_thrust: still(
    side({ load: "hips", scene: [...BENCH(8, 22, 38), FLOOR()], machine: [{ l: [36, 30, 48, 30], w: 3 }] }),
    { hip: [38, 36], torso: 172, arm: [60, 10], leg: [-8, 92], legFar: [-4, 88], foot: 0 },
  ),
  glute_kickback: still(side({ load: "none", cable: [4, 52], scene: [FLOOR(57)] }), { hip: [24, 38], torso: 0, arm: [90, 90], armFar: [94, 86], leg: [178, 150], legFar: [90, 180], footFar: 180 }),
  step_up: still(side({ scene: [{ r: [32, 47, 18, 12], rx: 1.4 }, FLOOR()] }), { hip: [28, 34], torso: -88, arm: [92, 90], armFar: [88, 88], leg: [-8, 98], legFar: [96, 92], foot: 0 }),
  hyperextension: still(
    side({ load: "none", scene: [{ l: [24, 37, 34, 37], w: 3 }, { l: [8, 41, 12, 39], w: 3 }, { l: [28, 38, 22, 59], w: 1.6 }] }),
    { hip: [30, 34], torso: -4, arm: [120, 0], leg: [168, 168], foot: 100 },
  ),
  abduction: still(side({ load: "none", scene: SEAT(24, 40), machine: [{ c: [36, 36, 2.6] }] }), { hip: [24, 40], torso: -96, arm: [96, 20], leg: [2, 90], legFar: [6, 90] }),
  standing_abduction: still(side({ load: "none", cable: [52, 56], scene: [FLOOR()] }), { ...STAND, arm: [94, 90], leg: [72, 90], legFar: [92, 90] }),
  nordic: still(side({ load: "none", scene: [FLOOR(56)] }), { hip: [30, 40], torso: -52, arm: [20, 10], leg: [72, 180], legFar: [76, 180], foot: 180 }),
} satisfies Record<string, PoseDef>;

export type PoseId = keyof typeof POSES;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPair = (a: [number, number], b: [number, number], t: number): [number, number] => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

/** Quadro entre o início (t = 0) e o pico (t = 1). Os campos que faltam num dos quadros valem o do outro. */
export function lerpFrame(a: Frame, b: Frame, t: number): Frame {
  const out: Frame = {
    hip: mixPair(a.hip, b.hip, t),
    torso: mix(a.torso, b.torso, t),
    arm: mixPair(a.arm, b.arm, t),
    armFar: mixPair(a.armFar ?? a.arm, b.armFar ?? b.arm, t),
    leg: mixPair(a.leg, b.leg, t),
    legFar: mixPair(a.legFar ?? a.leg, b.legFar ?? b.leg, t),
  };
  const opt = (k: "foot" | "footFar" | "thighK" | "armK" | "shrug", fallback?: number) => {
    const x = a[k] ?? fallback ?? b[k];
    const y = b[k] ?? fallback ?? a[k];
    if (a[k] !== undefined || b[k] !== undefined) out[k] = mix(x as number, y as number, t);
  };
  opt("foot");
  opt("footFar");
  opt("thighK", 1);
  opt("armK", 1);
  opt("shrug", 0);
  return out;
}
