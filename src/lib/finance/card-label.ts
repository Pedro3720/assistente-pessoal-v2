import { normalizeText } from "./text";

/** Tira a palavra "Cartão" (com ou sem acento) do começo do nome, se vier seguida de espaço. */
export function stripCardPrefix(name: string): string {
  const m = /^\s*(\S+)\s+/.exec(name);
  if (m && normalizeText(m[1]) === "cartao") return name.slice(m[0].length);
  return name;
}

/** "Cartão X" sem repetir a palavra quando o nome já começa com ela. */
export function cardLabel(name: string): string {
  const base = name.trim();
  if (!base) return "Cartão";
  return stripCardPrefix(base) === base ? `Cartão ${base}` : base;
}
