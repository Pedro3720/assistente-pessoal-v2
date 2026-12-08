import { normalizeText } from "./text";

/**
 * Nome com pelo menos este tamanho (com espaços) pode ter sido cortado pelo banco. O Bradesco corta o
 * nome do favorecido em cerca de 21 caracteres ("PEDRO VICTOR VIANA PI").
 */
const CUT_LEN = 20;
const MIN_LETTERS = 12;

/**
 * Pix (ou TED) para o próprio titular: o nome depois do último ":" é o nome do titular lido no PDF,
 * palavra por palavra. Só vale nome mais curto que o do titular quando ele parece cortado pelo banco
 * (e aí a última palavra pode estar pela metade). Nome mais longo que o do titular ("... FILHO") ou com
 * palavra diferente ("SILVANO" no lugar de "SILVA") é outra pessoa.
 */
export function isOwnTransfer(desc: string, holder: string | null): boolean {
  if (!holder || !/\b(pix|ted|doc|transf)/i.test(desc)) return false;
  const idx = desc.lastIndexOf(":");
  if (idx === -1) return false;
  const name = normalizeText(desc.slice(idx + 1));
  const own = normalizeText(holder);
  if (name.replace(/ /g, "").length < MIN_LETTERS) return false;

  const nw = name.split(" ").filter(Boolean);
  const ow = own.split(" ").filter(Boolean);
  if (nw.length > ow.length) return false;
  if (nw.length === ow.length && nw.every((w, i) => w === ow[i])) return true;

  // daqui para baixo o nome é mais curto que o do titular: só aceita se parecer cortado
  if (name.length < CUT_LEN) return false;
  const last = nw.length - 1;
  return nw.every((w, i) => (i < last ? w === ow[i] : ow[i].startsWith(w)));
}
