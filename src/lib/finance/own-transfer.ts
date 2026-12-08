import { normalizeText } from "./text";

/**
 * Pix (ou TED) para o próprio titular: o nome depois do último ":" bate com o titular lido no PDF.
 * O Bradesco corta o nome em 20 caracteres ("PEDRO VICTOR VIANA PI"), então vale prefixo nos dois
 * sentidos, comparando sem espaços, com no mínimo 12 letras.
 */
export function isOwnTransfer(desc: string, holder: string | null): boolean {
  if (!holder || !/\b(pix|ted|doc|transf)/i.test(desc)) return false;
  const idx = desc.lastIndexOf(":");
  if (idx === -1) return false;
  const name = normalizeText(desc.slice(idx + 1)).replace(/ /g, "");
  const own = normalizeText(holder).replace(/ /g, "");
  const shorter = Math.min(name.length, own.length);
  return shorter >= 12 && (own.startsWith(name) || name.startsWith(own));
}
