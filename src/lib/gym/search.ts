import type { Equipment, GymExercise, Muscle } from "@/types/gym";
import { EQUIPMENT_LABEL, MUSCLE_LABEL } from "./constants";
import { PHRASES, alternatives } from "./synonyms";

/** Minúsculas, sem acento e com espaços simples, para comparar nomes. */
export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export interface ExerciseQuery {
  text: string;
  muscles: Muscle[];
  equipment: Equipment[];
}

/** Termos da busca: expressões conhecidas (ex.: "hip thrust") primeiro, depois as palavras soltas. */
export function searchTerms(text: string): string[] {
  let rest = ` ${normalize(text)} `;
  const terms: string[] = [];
  for (const p of PHRASES) {
    if (rest.includes(` ${p} `)) {
      terms.push(p);
      rest = rest.replace(` ${p} `, " ");
    }
  }
  return [...terms, ...rest.split(" ").filter(Boolean)];
}

/**
 * Filtra a biblioteca: cada termo do texto (ou um sinônimo dele) precisa aparecer no nome, no grupo
 * muscular principal ou no equipamento, em qualquer ordem. O exercício também precisa estar num dos
 * grupos e num dos equipamentos escolhidos (lista vazia = todos). Arquivados nunca aparecem.
 * Mantém a ordem recebida.
 */
export function filterExercises(list: GymExercise[], q: ExerciseQuery): GymExercise[] {
  const terms = searchTerms(q.text).map(alternatives);
  return list.filter((e) => {
    if (e.archived) return false;
    if (q.muscles.length > 0 && !q.muscles.includes(e.primary_muscle)) return false;
    if (q.equipment.length > 0 && !q.equipment.includes(e.equipment)) return false;
    if (terms.length === 0) return true;
    const hay = normalize(`${e.name} ${MUSCLE_LABEL[e.primary_muscle]} ${EQUIPMENT_LABEL[e.equipment]}`);
    return terms.every((alts) => alts.some((t) => hay.includes(t)));
  });
}

const byName = (a: GymExercise, b: GymExercise) => a.name.localeCompare(b.name, "pt-BR");

/** Separa os exercícios do usuário dos da lista base, cada grupo em ordem alfabética. */
export function groupExercises(list: GymExercise[]): { mine: GymExercise[]; base: GymExercise[] } {
  return {
    mine: list.filter((e) => e.user_id !== null).sort(byName),
    base: list.filter((e) => e.user_id === null).sort(byName),
  };
}
