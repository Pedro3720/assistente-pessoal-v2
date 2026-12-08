import { normalizeText } from "./text";

/** "Cartão X" sem repetir a palavra quando o nome já começa com ela. */
export function cardLabel(name: string): string {
  return normalizeText(name).startsWith("cartao") ? name : `Cartão ${name}`;
}
