import type { ParsedStatement, PdfLine } from "./types";
import { lineText } from "./text";
import { parseBradescoConta } from "./bradesco-conta";
import { parseInterConta } from "./inter-conta";
import { parseBradescoCartao } from "./bradesco-cartao";
import { parseInterCartao } from "./inter-cartao";

export const UNKNOWN_FORMAT =
  "Formato não reconhecido. Aceitos: extrato e fatura do Bradesco e do Inter em PDF, ou OFX e CSV de qualquer banco.";

/** Descobre qual dos quatro modelos é o PDF e lê os lançamentos. */
export function parseStatementLines(lines: PdfLine[]): ParsedStatement {
  const all = lines.map(lineText).join("\n");
  const has = (s: string) => all.includes(s);
  if (has("Fatura Mensal") && has("Histórico de Lançamentos")) return parseBradescoCartao(lines);
  if (has("Despesas da fatura") && has("Resumo da fatura")) return parseInterCartao(lines);
  if (has("Extrato de:") && has("Histórico") && has("Docto.")) return parseBradescoConta(lines);
  if (has("Banco Inter") && has("Saldo do dia")) return parseInterConta(lines);
  throw new Error(UNKNOWN_FORMAT);
}
