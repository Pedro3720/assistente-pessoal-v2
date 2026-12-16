import type { Equipment, GymExercise, Muscle } from "@/types/gym";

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

/**
 * Filtra a biblioteca: todas as palavras do texto precisam aparecer no nome (em qualquer ordem),
 * e o exercício precisa estar num dos grupos e num dos equipamentos escolhidos (lista vazia = todos).
 * Arquivados nunca aparecem. Mantém a ordem recebida.
 */
export function filterExercises(list: GymExercise[], q: ExerciseQuery): GymExercise[] {
  const words = normalize(q.text).split(" ").filter(Boolean);
  return list.filter((e) => {
    if (e.archived) return false;
    if (q.muscles.length > 0 && !q.muscles.includes(e.primary_muscle)) return false;
    if (q.equipment.length > 0 && !q.equipment.includes(e.equipment)) return false;
    if (words.length === 0) return true;
    const name = normalize(e.name);
    return words.every((w) => name.includes(w));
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
