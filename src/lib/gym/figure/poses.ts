/**
 * Posturas dos bonequinhos da Academia. Corpo de perfil num quadro de 64 × 64.
 * Ângulos em graus na tela: 0 = direita, 90 = para baixo, -90 = para cima.
 * Em pé o corpo olha para a direita; deitado de costas, a cabeça fica à esquerda.
 */

export type Pt = [number, number];
/** [ângulo do segmento de cima, ângulo do de baixo] (braço: braço e antebraço; perna: coxa e canela) */
export type Limb = [number, number];

export type Prim =
  | { l: [number, number, number, number]; w?: number } // linha
  | { r: [number, number, number, number]; rx?: number } // retângulo cheio
  | { c: [number, number, number] }; // círculo vazado

export type Load = "hands" | "shoulders" | "hips" | "none";

export interface Pose {
  hip: Pt;
  /** ângulo do quadril para o pescoço */
  torso: number;
  arm: Limb;
  armFar?: Limb;
  leg: Limb;
  legFar?: Limb;
  /** ângulo do pé (padrão: canela - 90) */
  foot?: number;
  footFar?: number;
  /** de bruços: a frente do corpo fica para baixo */
  flip?: boolean;
  /** onde vai a carga (barra, halter, kettlebell, anilha) */
  load: Load;
  /** roldana da polia, quando o exercício é na polia */
  cable?: Pt;
  /** cenário sempre desenhado (banco, chão, apoio) */
  scene?: Prim[];
  /** estrutura desenhada quando é máquina, Smith ou polia */
  machine?: Prim[];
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

// Em pé de referência: quadril (30, 34), tronco para cima.
const STAND: Pick<Pose, "hip" | "torso" | "leg"> = { hip: [30, 34], torso: -90, leg: [90, 90] };

export const POSES = {
  stand: { ...STAND, arm: [92, 90], armFar: [88, 88], load: "hands", scene: [FLOOR()] },
  carry: { ...STAND, arm: [92, 90], armFar: [88, 88], load: "hands", scene: [FLOOR()] },
  shrug: { ...STAND, torso: -90, arm: [94, 92], armFar: [88, 88], load: "hands", scene: [FLOOR()] },
  curl: { ...STAND, arm: [96, -45], armFar: [88, -20], load: "hands", scene: [FLOOR()], cable: [40, 58] },
  curl_preacher: {
    hip: [24, 40], torso: -92, arm: [52, -30], leg: [4, 90], load: "hands",
    scene: [...SEAT(24, 40, false), { l: [27, 25, 37, 36], w: 3 }, { l: [33, 36, 33, 59], w: 1.6 }],
  },
  pushdown: { ...STAND, torso: -84, arm: [97, 78], armFar: [94, 70], load: "hands", cable: [44, 4], scene: [FLOOR()] },
  triceps_overhead: { ...STAND, arm: [-100, 115], armFar: [-96, 120], load: "hands", cable: [12, 52], scene: [FLOOR()] },
  kickback_arm: { hip: [24, 36], torso: -25, arm: [160, 175], armFar: [100, 95], leg: [80, 95], legFar: [100, 88], load: "hands", cable: [56, 40], scene: [FLOOR()] },
  skullcrusher: {
    hip: [40, 40], torso: 180, arm: [-102, 150], armFar: [-98, 145], leg: [18, 90], load: "hands",
    scene: [...BENCH(10, 46, 42)],
  },
  press_lying: {
    hip: [40, 40], torso: 180, arm: [-90, -90], armFar: [-94, -88], leg: [18, 90], load: "hands",
    scene: [...BENCH(10, 46, 42)],
    machine: [{ l: [12, 8, 12, 59], w: 2 }],
  },
  press_incline: {
    hip: [40, 44], torso: -150, arm: [-75, -90], armFar: [-80, -92], leg: [12, 95], load: "hands",
    scene: [{ l: [42, 47, 14, 31], w: 3.2 }, { l: [40, 47, 40, 59], w: 1.6 }, { l: [20, 35, 20, 59], w: 1.6 }],
    machine: [{ l: [10, 6, 10, 59], w: 2 }],
  },
  press_decline: {
    hip: [38, 36], torso: 165, arm: [-95, -90], armFar: [-99, -88], leg: [30, 100], load: "hands",
    scene: [{ l: [42, 38.5, 8, 47.5], w: 3.2 }, { l: [14, 47, 14, 59], w: 1.6 }, { l: [38, 40, 38, 59], w: 1.6 }],
    machine: [{ l: [10, 6, 10, 59], w: 2 }],
  },
  press_seated: {
    hip: [24, 40], torso: -92, arm: [-8, -2], armFar: [-4, 0], leg: [2, 90], load: "hands",
    scene: [...SEAT(24, 40)],
    machine: [{ l: [44, 12, 44, 59], w: 2 }, { l: [44, 24, 40, 24], w: 2 }],
  },
  fly_lying: {
    hip: [40, 40], torso: 180, arm: [-55, -95], armFar: [-125, -85], leg: [18, 90], load: "hands",
    scene: [...BENCH(10, 46, 42)],
  },
  fly_standing: { ...STAND, torso: -80, arm: [30, 55], armFar: [20, 50], load: "hands", cable: [6, 6], scene: [FLOOR()] },
  pec_deck: {
    hip: [24, 40], torso: -92, arm: [10, -60], armFar: [175, -60], leg: [2, 90], load: "none",
    scene: [...SEAT(24, 40)],
    machine: [{ l: [40, 8, 40, 59], w: 2 }],
  },
  pullover: {
    hip: [40, 40], torso: 180, arm: [-160, -165], armFar: [-165, -170], leg: [18, 90], load: "hands",
    scene: [...BENCH(14, 46, 42)],
  },
  pushup: { hip: [28, 44], torso: -17, arm: [91, 89], armFar: [95, 85], leg: [164, 164], foot: 100, load: "none", scene: [FLOOR(60)] },
  dip: {
    hip: [30, 36], torso: -86, arm: [128, 38], armFar: [124, 42], leg: [100, 150], legFar: [96, 145], load: "none",
    scene: [{ l: [22, 32, 42, 32], w: 2.2 }, { l: [40, 32, 40, 59], w: 1.6 }],
  },
  row_bent: { hip: [24, 36], torso: -32, arm: [125, 70], armFar: [118, 75], leg: [78, 102], legFar: [84, 96], load: "hands", scene: [FLOOR()] },
  row_seated: {
    hip: [20, 44], torso: -96, arm: [150, 12], armFar: [146, 16], leg: [-4, 12], load: "hands", cable: [60, 44],
    scene: [{ r: [12, 46.5, 16, 3], rx: 1.4 }, { l: [20, 49.5, 20, 59], w: 1.6 }, { l: [44, 36, 44, 52], w: 2.6 }],
  },
  row_machine: {
    hip: [22, 42], torso: -86, arm: [160, 10], armFar: [155, 14], leg: [8, 90], load: "none",
    scene: [...SEAT(22, 42, false), { l: [36, 22, 36, 40], w: 3 }],
    machine: [{ l: [48, 10, 48, 59], w: 2 }, { l: [48, 28, 42, 30], w: 2 }],
  },
  row_inverted: { hip: [30, 44], torso: -152, arm: [-75, -88], armFar: [-80, -92], leg: [12, 14], foot: -70, load: "none", scene: [{ l: [8, 14, 34, 14], w: 2.2 }, FLOOR(52)] },
  pulldown: {
    hip: [28, 44], torso: -96, arm: [118, -70], armFar: [112, -76], leg: [2, 90], load: "hands", cable: [34, 3],
    scene: [{ r: [20, 46.5, 16, 3], rx: 1.4 }, { l: [28, 49.5, 28, 59], w: 1.6 }, { c: [39, 41.5, 2.4] }],
  },
  pullup: {
    hip: [30, 42], torso: -90, arm: [-62, -112], armFar: [-66, -116], leg: [102, 128], legFar: [96, 122], load: "none",
    scene: [{ l: [14, 7, 46, 7], w: 2.2 }, { l: [16, 7, 16, 3], w: 1.6 }, { l: [44, 7, 44, 3], w: 1.6 }],
  },
  ohp: {
    hip: [26, 40], torso: -92, arm: [-70, -98], armFar: [-74, -100], leg: [2, 90], load: "hands",
    scene: [...SEAT(26, 40)],
    machine: [{ l: [42, 4, 42, 59], w: 2 }],
  },
  raise: { ...STAND, arm: [-4, -6], armFar: [12, 8], load: "hands", cable: [18, 58], scene: [FLOOR()] },
  reverse_fly: { hip: [24, 36], torso: -24, arm: [40, 50], armFar: [130, 120], leg: [80, 100], legFar: [86, 94], load: "hands", scene: [FLOOR()] },
  face_pull: { ...STAND, arm: [-172, -30], armFar: [-168, -36], load: "hands", cable: [60, 14], scene: [FLOOR()] },
  upright_row: { ...STAND, arm: [-14, 155], armFar: [-8, 160], load: "hands", cable: [34, 58], scene: [FLOOR()] },
  wrist_curl: {
    hip: [22, 40], torso: -78, arm: [74, -6], armFar: [78, -2], leg: [2, 90], load: "hands",
    scene: [...SEAT(22, 40, false)],
  },
  squat: {
    hip: [26, 43], torso: -58, arm: [118, -40], armFar: [112, -46], leg: [12, 108], legFar: [16, 104], load: "shoulders",
    scene: [FLOOR()],
    machine: [{ l: [14, 4, 14, 59], w: 2 }],
  },
  leg_press: {
    hip: [31, 47], torso: -150, arm: [70, 40], leg: [-40, 6], legFar: [-36, 10], foot: -84, load: "none",
    scene: [{ l: [34, 50, 11, 37], w: 3.2 }, { l: [18, 42, 18, 59], w: 1.6 }],
    machine: [{ l: [53, 30, 56, 48], w: 3 }, { l: [40, 58, 62, 26], w: 1.4 }],
  },
  hack_squat: {
    hip: [32, 44], torso: -104, arm: [62, -100], leg: [-10, 115], legFar: [-6, 110], load: "none",
    scene: [FLOOR()],
    machine: [{ l: [22, 8, 34, 56], w: 3 }, { l: [40, 59, 56, 54], w: 2 }],
  },
  lunge: { hip: [30, 37], torso: -90, arm: [92, 90], armFar: [88, 88], leg: [14, 92], legFar: [116, 172], footFar: 100, load: "hands", scene: [FLOOR()] },
  step_up: { hip: [28, 34], torso: -88, arm: [92, 90], armFar: [88, 88], leg: [-8, 98], legFar: [96, 92], load: "hands", scene: [{ r: [32, 47, 18, 12], rx: 1.4 }, FLOOR()] },
  leg_extension: {
    hip: [24, 40], torso: -96, arm: [96, 30], leg: [2, 12], legFar: [4, 18], foot: -70, load: "none",
    scene: [...SEAT(24, 40)],
    machine: [{ c: [46, 43, 2.4] }],
  },
  leg_curl_lying: {
    hip: [36, 40], torso: 180, flip: true, arm: [100, 165], leg: [0, -58], legFar: [2, -48], foot: 30, load: "none",
    scene: [...BENCH(10, 50, 43)],
    machine: [{ c: [52, 24, 2.4] }],
  },
  leg_curl_seated: {
    hip: [24, 40], torso: -98, arm: [94, 26], leg: [2, 124], legFar: [4, 118], load: "none",
    scene: [...SEAT(24, 40)],
    machine: [{ c: [40, 36, 2.4] }],
  },
  hinge: { hip: [24, 33], torso: -28, arm: [92, 90], armFar: [88, 88], leg: [84, 96], legFar: [88, 92], load: "hands", scene: [FLOOR()] },
  good_morning: { hip: [24, 33], torso: -14, arm: [-120, 150], leg: [86, 94], legFar: [90, 90], load: "shoulders", scene: [FLOOR()] },
  hip_thrust: {
    hip: [38, 36], torso: 172, arm: [60, 10], leg: [-8, 92], legFar: [-4, 88], load: "hips",
    scene: [...BENCH(8, 22, 38), FLOOR()],
    machine: [{ l: [36, 30, 48, 30], w: 3 }],
  },
  glute_kickback: { hip: [24, 38], torso: 0, arm: [90, 90], armFar: [94, 86], leg: [178, 150], legFar: [90, 180], footFar: 180, load: "none", cable: [4, 52], scene: [FLOOR(57)] },
  calf_raise: { hip: [30, 32], torso: -90, arm: [92, 90], armFar: [88, 88], leg: [90, 90], foot: 50, load: "hands", scene: [{ r: [30, 54, 14, 5], rx: 1 }, FLOOR(59)], machine: [{ l: [24, 16, 36, 16], w: 3 }] },
  crunch: { hip: [38, 50], torso: -154, arm: [-118, 150], leg: [-58, 62], legFar: [-54, 66], load: "none", scene: [FLOOR(53)] },
  crunch_cable: { hip: [22, 36], torso: 38, arm: [62, -84], leg: [92, 180], legFar: [96, 180], foot: 180, load: "none", cable: [50, 4], scene: [FLOOR(58)] },
  leg_raise: {
    hip: [30, 40], torso: -90, arm: [-84, -96], armFar: [-88, -94], leg: [-8, 70], legFar: [-4, 76], load: "none",
    scene: [{ l: [16, 6, 44, 6], w: 2.2 }],
  },
  plank: { hip: [30, 46], torso: -10, arm: [92, 0], armFar: [96, 4], leg: [170, 170], foot: 100, load: "none", scene: [FLOOR(58)] },
  hyperextension: {
    hip: [30, 34], torso: -4, arm: [120, 0], leg: [168, 168], foot: 100, load: "none",
    scene: [{ l: [24, 37, 34, 37], w: 3 }, { l: [8, 41, 12, 39], w: 3 }, { l: [28, 38, 22, 59], w: 1.6 }],
  },
  abduction: {
    hip: [24, 40], torso: -96, arm: [96, 20], leg: [2, 90], legFar: [6, 90], load: "none",
    scene: [...SEAT(24, 40)],
    machine: [{ c: [36, 36, 2.6] }],
  },
  standing_abduction: { ...STAND, arm: [94, 90], leg: [72, 90], legFar: [92, 90], load: "none", cable: [52, 56], scene: [FLOOR()] },
  nordic: { hip: [30, 40], torso: -52, arm: [20, 10], leg: [72, 180], legFar: [76, 180], foot: 180, load: "none", scene: [FLOOR(56)] },
} satisfies Record<string, Pose>;

export type PoseId = keyof typeof POSES;
