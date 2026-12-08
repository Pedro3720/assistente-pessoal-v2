import { normalizeText } from "./text";

/** Palavras que não identificam a loja: prefixos de adquirente, tipo de Pix e ligação. */
const IGNORE = new Set([
  "dl", "ifd", "ebn", "pg", "pag", "mp", "jim", "com", "infpay",
  "pix", "enviado", "recebido", "rem", "des", "cp", "ted", "doc",
  "de", "da", "do", "dos", "das", "e",
]);

/**
 * Chave da loja ou pessoa de uma descrição, para achar o mesmo estabelecimento no histórico:
 * as duas primeiras palavras que importam, sem parcela, números soltos e prefixos de adquirente.
 * "DL *UberRides" e "DL*UberRides" viram "uberrides"; "PIX RECEBIDO: DANIELLE DE LIMA VIAN" e
 * "Pix recebido: Danielle de Lima Viana" viram "danielle lima". Sobrando só número ("99"), fica ele.
 */
export function merchantKey(description: string): string {
  const base = normalizeText(description)
    .replace(/\bparcela \d+ de \d+\b/g, " ")
    .replace(/\b\d{2} \d{2}$/, " ")
    .trim();
  const words = base.split(" ").filter((w) => w.length >= 2 && !/^\d+$/.test(w) && !IGNORE.has(w));
  if (words.length > 0) return words.slice(0, 2).join(" ");
  return base.split(" ").filter(Boolean).slice(0, 2).join(" ");
}
