import type { Equipment, Muscle } from "@/types/gym";
import { normalize } from "../search";
import type { PoseId } from "./poses";

/**
 * Postura do bonequinho a partir do nome (sem acento, minúsculo), em ordem de prioridade.
 * A primeira regra cujas palavras aparecem no nome vence; sem regra, vale o músculo principal.
 */
const RULES: [RegExp, PoseId | ((eq: Equipment) => PoseId)][] = [
  [/panturrilha|tibial|ponta de pe/, "calf_raise"],
  [/leg press/, "leg_press"],
  [/agachamento hack|hack invertido|v squat|pendulo|belt squat/, "hack_squat"],
  [/flexao nordica/, "nordic"],
  [/flexao lateral de tronco/, "stand"],
  [/flexao diamante|flexao/, "pushup"],
  [/triceps testa|jm press|tate press/, "skullcrusher"],
  [/triceps frances/, "triceps_overhead"],
  [/triceps coice/, "kickback_arm"],
  [/triceps mergulho|mergulho|paralelas/, "dip"],
  [/triceps|pulley/, "pushdown"],
  [/supino fechado/, "press_lying"],
  [/supino inclinado/, (eq) => (eq === "machine" ? "press_seated" : "press_incline")],
  [/supino declinado/, (eq) => (eq === "machine" ? "press_seated" : "press_decline")],
  [/supino/, (eq) => (eq === "machine" ? "press_seated" : "press_lying")],
  [/svend/, "press_seated"],
  [/crucifixo inverso|deltoide posterior/, (eq) => (eq === "cable" ? "face_pull" : eq === "machine" ? "row_machine" : "reverse_fly")],
  [/crucifixo/, (eq) => (eq === "machine" ? "pec_deck" : eq === "cable" ? "fly_standing" : "fly_lying")],
  [/crossover/, "fly_standing"],
  [/pullover|pulldown/, (eq) => (eq === "cable" ? "pushdown" : "pullover")],
  [/remada alta/, "upright_row"],
  [/remada invertida|remada suspensa/, "row_inverted"],
  [/remada/, (eq) => (eq === "cable" ? "row_seated" : eq === "machine" ? "row_machine" : "row_bent")],
  [/puxada alta para trapezio/, "upright_row"],
  [/puxada/, "pulldown"],
  [/barra fixa supinada com peso|barra fixa/, "pullup"],
  [/encolhimento/, "shrug"],
  [/face pull|rotacao externa|elevacao em y|y no banco/, "face_pull"],
  [/elevacao lateral|elevacao frontal/, "raise"],
  [/desenvolvimento|push press|arremesso|levantamento turco/, "ohp"],
  [/rosca de punho|enrolador|desvio radial/, "wrist_curl"],
  [/rosca scott|rosca spider/, "curl_preacher"],
  [/rosca/, "curl"],
  [/agachamento bulgaro|afundo|passada|cossaco/, "lunge"],
  [/subida no banco/, "step_up"],
  [/agachamento/, "squat"],
  [/cadeira extensora|extensora/, "leg_extension"],
  [/mesa flexora|flexora deitado/, "leg_curl_lying"],
  [/flexora/, "leg_curl_seated"],
  [/bom dia/, "good_morning"],
  [/stiff|terra|rack pull|swing|pull through|glute ham/, "hinge"],
  [/elevacao pelvica|ponte de gluteo/, "hip_thrust"],
  [/coice|extensao de quadril|quatro apoios/, "glute_kickback"],
  [/abducao de quadril em pe|abducao em pe|abducao na polia|abducao unilateral|caminhada lateral/, "standing_abduction"],
  [/abdu|adu/, "abduction"],
  [/hiperextensao|extensao lombar|superman|perdigueiro/, "hyperextension"],
  [/elevacao de pernas|elevacao de joelhos|toque nos pes|infra|vela|canivete|tesoura|dragon|limpador|windshield|hollow/, "leg_raise"],
  [/prancha|escalador|roda abdominal/, "plank"],
  [/abdominal ajoelhado|abdominal em pe/, "crunch_cable"],
  [/abdominal|giro russo|lenhador|pallof|rotacao de tronco/, "crunch"],
  [/caminhada do fazendeiro|pegada/, "carry"],
];

const BY_MUSCLE: Record<Muscle, PoseId> = {
  chest: "press_lying",
  lats: "row_bent",
  traps: "shrug",
  lower_back: "hinge",
  shoulders: "ohp",
  biceps: "curl",
  triceps: "pushdown",
  forearms: "wrist_curl",
  abs: "crunch",
  quads: "squat",
  hamstrings: "leg_curl_lying",
  glutes: "hip_thrust",
  calves: "calf_raise",
  adductors: "abduction",
  abductors: "abduction",
};

export function pickPose(ex: { name: string; equipment: Equipment; primary_muscle: Muscle }): PoseId {
  const n = normalize(ex.name);
  for (const [re, pose] of RULES) if (re.test(n)) return typeof pose === "function" ? pose(ex.equipment) : pose;
  return BY_MUSCLE[ex.primary_muscle];
}
