import type { ParsedStatement, PdfCell, PdfLine, StatementTx } from "./types";
import { brDate, lineText, parseBRL, textBetween } from "./text";

const DOC = /^\d{5,}$/;
const DOC_MIN = 290;
const DOC_MAX = 335;
/**
 * Largura média de um caractere dos valores no PDF do Bradesco, em pontos. Os valores são alinhados à
 * direita, então a borda direita (x + largura) é estável por coluna, enquanto a esquerda varia com o
 * tamanho do número. Ex.: "0,01" começa em 413 e "1.200,00" em 399, os dois terminam perto de 427.
 */
const CHAR_W = 3.5;

const isTotal = (l: PdfLine | undefined) => /^Total$/i.test(l?.cells[0]?.s ?? "");

/** Cabeçalho e rodapé que se repetem a cada página ("Extrato de: ... Folha: 2/3" e a linha das colunas). */
function isBoilerplate(l: PdfLine): boolean {
  return (
    l.cells.some((c) => /Folha:\s*\d/i.test(c.s) || /^Extrato de:/i.test(c.s)) ||
    (l.cells.some((c) => c.s.startsWith("Crédito")) && l.cells.some((c) => c.s.startsWith("Débito")))
  );
}

const isRemDes = (l: PdfLine) => /^(REM|DES):/i.test(l.cells[0]?.s ?? "");

/**
 * Extrato da conta do Bradesco (app Bradesco Celular). Cada lançamento ocupa de 1 a 3 linhas: o tipo
 * ("PIX ENVIADO") na linha de cima, a linha com documento e valor, e "REM:/DES:" (ou o nome do
 * favorecido) na de baixo. A data só aparece no primeiro lançamento do dia.
 *
 * Sem "REM:/DES:", um nome solto entre dois lançamentos é ambíguo (pode ser o detalhe do de cima ou o
 * tipo do de baixo). A regra: vai para o de cima, a menos que a linha seguinte já seja o lançamento
 * de baixo, que aí fica sem linha de tipo e o nome vira o tipo dele.
 */
export function parseBradescoConta(lines: PdfLine[]): ParsedStatement {
  const headCols = lines.findIndex((l) => l.cells.some((c) => c.s.startsWith("Crédito")) && l.cells.some((c) => c.s.startsWith("Débito")));
  if (headCols === -1) throw new Error("Extrato do Bradesco sem o cabeçalho de colunas.");
  const col = (prefix: string) => lines[headCols].cells.find((c) => c.s.startsWith(prefix))?.x ?? -1;
  // Cada coluna vai do início do próprio cabeçalho até o início do seguinte.
  const cols = [
    { kind: "credit" as const, x: col("Crédito") },
    { kind: "debit" as const, x: col("Débito") },
    { kind: "balance" as const, x: col("Saldo") },
  ]
    .filter((c) => c.x >= 0)
    .sort((a, b) => a.x - b.x);

  /** Coluna de um valor pela borda direita estimada; null se estiver antes da primeira coluna. */
  const columnOf = (c: PdfCell) => {
    const right = c.x + c.s.length * CHAR_W;
    let found: (typeof cols)[number] | null = null;
    for (const k of cols) if (right >= k.x) found = k;
    return found?.kind ?? null;
  };

  /** Valor com sinal de uma linha de lançamento (crédito positivo, débito negativo), ou null. */
  const amountOf = (l: PdfLine): number | null => {
    let amount: number | null = null;
    for (const c of l.cells) {
      if (c.x < DOC_MAX) continue;
      const v = parseBRL(c.s);
      if (v === null) continue;
      const kind = columnOf(c);
      if (kind === "credit") amount = Math.abs(v);
      else if (kind === "debit") amount = -Math.abs(v);
    }
    return amount;
  };

  /** Linha de lançamento: tem valor em Crédito ou Débito (com ou sem número de documento). */
  const isTxLine = (l: PdfLine | undefined): boolean =>
    !!l && !isTotal(l) && !isBoilerplate(l) && (amountOf(l) !== null || l.cells.some((c) => c.x >= DOC_MIN && c.x < DOC_MAX && DOC.test(c.s)));

  /** Linha só de texto (tipo do lançamento ou "REM:/DES:"), sem documento, valor nem data. */
  const isTextLine = (l: PdfLine | undefined): l is PdfLine =>
    !!l && !isTotal(l) && !isBoilerplate(l) && !isTxLine(l) && !l.cells.some((c) => parseBRL(c.s) !== null) && !brDate(l.cells[0]?.s ?? "");

  const holderLine = lines.find((l) => /^Nome:/i.test(l.cells[0]?.s ?? ""));
  const holder = holderLine ? lineText(holderLine).replace(/^Nome:\s*/i, "").trim() || null : null;

  const txs: StatementTx[] = [];
  const used = new Set<number>();
  let date: string | null = null;

  for (let i = headCols + 1; i < lines.length; i++) {
    const l = lines[i];
    if (isTotal(l)) break;
    const d = brDate(l.cells[0]?.s ?? "");
    if (d && l.cells[0].x < 100) date = d;
    if (!isTxLine(l) || !date) continue;

    const amount = amountOf(l);
    if (amount === null) continue;

    const parts: string[] = [];
    const prev = lines[i - 1];
    if (!used.has(i - 1) && isTextLine(prev) && prev.page === l.page && !isRemDes(prev)) {
      parts.push(lineText(prev));
      used.add(i - 1);
    }
    const inline = textBetween(l, 100, DOC_MIN);
    if (inline) parts.push(inline);
    let detail = "";
    const next = lines[i + 1];
    if (isTextLine(next) && next.page === l.page && (isRemDes(next) || !isTxLine(lines[i + 2]))) {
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
