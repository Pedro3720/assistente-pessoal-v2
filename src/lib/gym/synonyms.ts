/**
 * Sinônimos da busca de exercícios. Cada grupo reúne termos equivalentes, já sem acento e em
 * minúsculas: buscar qualquer um deles acha os nomes que trazem qualquer outro.
 * Inclui os nomes em inglês mais usados na academia e apelidos comuns.
 */
export const SYNONYM_GROUPS: string[][] = [
  ["supino", "bench", "bench press"],
  ["agachamento", "squat", "agacha"],
  ["terra", "deadlift", "levantamento terra"],
  ["stiff", "rdl", "romeno", "terra romeno"],
  ["desenvolvimento", "ohp", "militar", "shoulder press", "overhead press"],
  ["puxada", "pulldown", "lat pulldown", "pulley costas"],
  ["barra fixa", "pull up", "pullup", "chin up", "chinup"],
  ["rosca", "curl"],
  ["panturrilha", "calf", "gemeos", "gemeo"],
  ["elevacao pelvica", "hip thrust", "thrust"],
  ["extensora", "leg extension", "extensao de pernas"],
  ["flexora", "leg curl", "mesa flexora"],
  ["crucifixo", "fly", "voador", "pec deck", "peck deck"],
  ["remada", "row"],
  ["abdominal", "abs", "crunch", "abdomen"],
  ["prancha", "plank"],
  ["afundo", "lunge", "passada"],
  ["encolhimento", "shrug"],
  ["elevacao lateral", "lateral raise"],
  ["elevacao frontal", "front raise"],
  ["mergulho", "dip", "paralelas"],
  ["triceps", "pushdown"],
  ["face pull", "puxada para o rosto"],
  ["polia", "cabo", "cable", "crossover"],
  ["halter", "dumbbell", "haltere", "halteres"],
  ["barra", "barbell"],
  ["maquina", "machine", "aparelho"],
  ["kettlebell", "kb"],
  ["peso do corpo", "calistenia", "bodyweight"],
  ["gluteo", "gluteos", "glute", "bumbum"],
  ["peito", "peitoral", "chest"],
  ["dorsais", "costas", "back", "lats"],
  ["ombros", "ombro", "deltoide", "shoulder"],
  ["quadriceps", "coxa", "quads"],
  ["posteriores", "posterior", "isquiotibiais", "hamstring"],
  ["antebracos", "antebraco", "forearm", "punho"],
  ["lombar", "lower back"],
  ["trapezio", "traps"],
];

/** Termos com mais de uma palavra, do maior para o menor (para achar na busca antes das palavras soltas). */
export const PHRASES = [...new Set(SYNONYM_GROUPS.flat().filter((t) => t.includes(" ")))].sort((a, b) => b.length - a.length);

const INDEX = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) INDEX.set(term, [...new Set([...(INDEX.get(term) ?? []), ...group])]);
}

/** Alternativas de um termo da busca (sempre inclui o próprio termo). */
export function alternatives(term: string): string[] {
  return INDEX.get(term) ?? [term];
}
