import type { ParsedStatement, PdfLine, StatementTx } from "./types";
import { isoDate, lineText, monthFromName, parseBRL, textBetween } from "./text";

const DAY = /^(\d{1,2}) de ([A-Za-zÀ-ú]+) de (\d{4})$/;

/** Tira as aspas e o "Cp :12345678-" que o Inter põe antes do nome no Pix. */
export function cleanInterDescription(s: string): string {
  return s
    .replace(/["“”]/g, "")
    .replace(/Cp\s*:\s*\d+-/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extrato da conta do Inter. Um cabeçalho por dia ("4 de Dezembro de 2026 | Saldo do dia") e uma linha
 * por lançamento: descrição, valor (com "-" na saída) e saldo por transação, que é ignorado.
 */
export function parseInterConta(lines: PdfLine[]): ParsedStatement {
  const cpf = lines.findIndex((l) => /^CPF\/CNPJ/i.test(l.cells[0]?.s ?? ""));
  const holder = cpf > 0 ? lineText(lines[cpf - 1]).trim() || null : null;

  const txs: StatementTx[] = [];
  let date: string | null = null;
  for (const l of lines) {
    const first = l.cells[0];
    if (!first) continue;
    const day = DAY.exec(first.s);
    if (day) {
      const m = monthFromName(day[2]);
      // Mês que não reconhecemos: melhor pular os lançamentos do dia do que datá-los no dia anterior.
      date = m ? isoDate(Number(day[3]), m, Number(day[1])) : null;
      continue;
    }
    if (!date || first.x >= 100) continue;
    const valueCell = l.cells.find((c) => c.x >= 380 && c.x < 470 && parseBRL(c.s) !== null);
    if (!valueCell) continue;
    const amount = parseBRL(valueCell.s)!;
    const description = cleanInterDescription(textBetween(l, 0, 380)) || "Sem descrição";
    txs.push({ id: `inter-conta-${txs.length}`, date, description, amount, installment: null });
  }

  return { layout: "inter-conta", kind: "conta", bank: "Inter", holder, cardLast4: [], dueDate: null, total: null, txs };
}
