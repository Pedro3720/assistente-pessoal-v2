/**
 * Texto comparável: minúsculas, sem acento, só letras e números separados por um espaço.
 * Base das regras de categoria e da busca de pagamento de contas.
 */
export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Palavras com pelo menos `min` letras, sem as que são só número. */
export function words(s: string, min = 3): string[] {
  return normalizeText(s)
    .split(" ")
    .filter((w) => w.length >= min && !/^\d+$/.test(w));
}
