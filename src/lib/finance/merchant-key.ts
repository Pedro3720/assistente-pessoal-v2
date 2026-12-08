import { normalizeText } from "./text";

/** Palavras que não identificam a loja: prefixos de adquirente, tipo de Pix e ligação. */
const IGNORE = new Set([
  "dl", "ifd", "ebn", "pg", "pag", "mp", "jim", "com", "infpay",
  "pix", "enviado", "recebido", "rem", "des", "cp", "ted", "doc",
  "de", "da", "do", "dos", "das", "e", "parc", "parcela", "estorno",
]);

/** Palavras de descrição genérica: sozinhas não dizem quem recebeu ("PAG BOLETO BANCARIO", "PAGAMENTO ON LINE"). */
const GENERIC = new Set([
  "pagamento", "pagto", "boleto", "bancario", "on", "line", "online", "eletron", "cobranca",
  "transferencia", "titulo", "enviado", "recebido",
]);

/**
 * Chave da loja ou pessoa de uma descrição, para achar o mesmo estabelecimento no histórico.
 * - Com ":" ("PIX ENVIADO: Fulano", "PAGTO ELETRON COBRANCA: Loja"), vale só o que vem depois do último
 *   ":", que é quem recebeu ou pagou. Para nomes, as duas primeiras palavras que importam mais as 3
 *   primeiras letras da terceira, para separar "Maria Silva Santos" de "Maria Silva Souza" sem perder o
 *   nome cortado pelo banco ("DANIELLE DE LIMA VIAN" e "Danielle de Lima Viana" viram "danielle lima via").
 * - Sem ":", as duas primeiras palavras que importam, sem parcela, números soltos e prefixos de
 *   adquirente: "DL *UberRides" e "DL*UberRides" viram "uberrides". Sobrando só número ("99"), fica ele.
 * - Descrição genérica sem nome ("PAG BOLETO BANCARIO", "PIX ENVIADO") devolve "", que fica fora do histórico.
 */
export function merchantKey(description: string): string {
  const colon = description.lastIndexOf(":");
  const after = colon === -1 ? "" : description.slice(colon + 1).trim();
  const named = after.length > 0;
  const base = normalizeText(named ? after : description)
    .replace(/\bparcela \d+ de \d+\b/g, " ")
    .trim();
  const words = base.split(" ").filter((w) => w.length >= 2 && !/^\d+$/.test(w) && !IGNORE.has(w));
  if (words.length > 0 && words.every((w) => GENERIC.has(w))) return "";
  if (words.length > 0) {
    const key = words.slice(0, 2);
    if (named && words[2]) key.push(words[2].slice(0, 3));
    return key.join(" ");
  }
  if (base.split(" ").some((w) => GENERIC.has(w))) return "";
  return base.split(" ").filter(Boolean).slice(0, 2).join(" ");
}
