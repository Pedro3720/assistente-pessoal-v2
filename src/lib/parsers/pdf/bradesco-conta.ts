import type { ParsedStatement, PdfLine, StatementTx } from "./types";
import { brDate, lineText, parseBRL, textBetween } from "./text";

const DOC = /^\d{5,}$/;
const DOC_MIN = 290;
const DOC_MAX = 335;

/** Linha de lançamento: tem número de documento na coluna "Docto.". */
function isTxLine(l: PdfLine | undefined): boolean {
  return !!l && l.cells.some((c) => c.x >= DOC_MIN && c.x < DOC_MAX && DOC.test(c.s));
}

/** Linha só de texto (tipo do lançamento ou "REM:/DES:"), sem documento nem valor. */
function isTextLine(l: PdfLine | undefined): boolean {
  return !!l && !isTxLine(l) && !l.cells.some((c) => parseBRL(c.s) !== null) && !brDate(l.cells[0]?.s ?? "");
}

const isRemDes = (l: PdfLine) => /^(REM|DES):/i.test(l.cells[0]?.s ?? "");

/**
 * Extrato da conta do Bradesco (app Bradesco Celular). Cada lançamento ocupa de 1 a 3 linhas: o tipo
 * ("PIX ENVIADO") na linha de cima, a linha com documento e valor, e "REM:/DES:" (ou o nome do
 * favorecido) na de baixo. A data só aparece no primeiro lançamento do dia.
 */
export function parseBradescoConta(lines: PdfLine[]): ParsedStatement {
  const head = lines.findIndex((l) => l.cells.some((c) => c.s.startsWith("Crédito")) && l.cells.some((c) => c.s.startsWith("Débito")));
  if (head === -1) throw new Error("Extrato do Bradesco sem o cabeçalho de colunas.");
  const col = (prefix: string) => lines[head].cells.find((c) => c.s.startsWith(prefix))?.x ?? -1;
  const cols = [
    { kind: "credit" as const, x: col("Crédito") },
    { kind: "debit" as const, x: col("Débito") },
    { kind: "balance" as const, x: col("Saldo") },
  ].filter((c) => c.x >= 0);

  const holderLine = lines.find((l) => /^Nome:/i.test(l.cells[0]?.s ?? ""));
  const holder = holderLine ? lineText(holderLine).replace(/^Nome:\s*/i, "").trim() || null : null;

  const txs: StatementTx[] = [];
  const used = new Set<number>();
  let date: string | null = null;

  for (let i = head + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^Total$/i.test(l.cells[0]?.s ?? "")) break;
    const d = brDate(l.cells[0]?.s ?? "");
    if (d && l.cells[0].x < 100) date = d;
    if (!isTxLine(l) || !date) continue;

    let amount: number | null = null;
    for (const c of l.cells) {
      if (c.x < DOC_MAX) continue;
      const v = parseBRL(c.s);
      if (v === null) continue;
      const nearest = cols.reduce((a, b) => (Math.abs(b.x - c.x) < Math.abs(a.x - c.x) ? b : a));
      if (nearest.kind === "credit") amount = Math.abs(v);
      else if (nearest.kind === "debit") amount = -Math.abs(v);
    }
    if (amount === null) continue;

    const parts: string[] = [];
    const prev = lines[i - 1];
    if (i - 1 > head && !used.has(i - 1) && isTextLine(prev) && !isRemDes(prev)) {
      parts.push(lineText(prev));
      used.add(i - 1);
    }
    const inline = textBetween(l, 100, DOC_MIN);
    if (inline) parts.push(inline);
    let detail = "";
    const next = lines[i + 1];
    if (isTextLine(next) && !/^Total$/i.test(next.cells[0]?.s ?? "") && (isRemDes(next) || !isTxLine(lines[i + 2]))) {
      detail = lineText(next)
        .replace(/^(REM|DES):\s*/i, "")
        .replace(/\s+\d{2}\/\d{2}$/, "")
        .trim();
      used.add(i + 1);
    }
    const main = parts.join(" ").replace(/\s+/g, " ").trim();
    const description = main && detail ? `${main}: ${detail}` : main || detail || "Sem descrição";
    txs.push({ id: `bradesco-conta-${txs.length}`, date, description, amount, installment: null });
  }

  return { layout: "bradesco-conta", kind: "conta", bank: "Bradesco", holder, cardLast4: [], dueDate: null, total: null, txs };
}
