import type { ParsedStatement, PdfLine, StatementTx } from "./types";
import { brDate, isoDate, parseBRL, textBetween } from "./text";

const SHORT_DATE = /^(\d{2})\/(\d{2})$/;
const CARD = /^\d{4} XXXX XXXX (\d{4})$/;

/** Separa "kk/nn" do fim da descrição, mesmo grudado ("RIO G01/02"), mas não no meio de um número ("2012/12"). */
export function splitTrailingInstallment(desc: string): { description: string; installment: { no: number; total: number } | null } {
  const m = /\s*(?<![\d/])(\d{2})\/(\d{2})$/.exec(desc);
  if (m) {
    const no = Number(m[1]);
    const total = Number(m[2]);
    if (total >= 2 && no >= 1 && no <= total) {
      return { description: desc.slice(0, m.index).trim(), installment: { no, total } };
    }
  }
  return { description: desc.trim(), installment: null };
}

/** Valor abaixo do rótulo (mesma coluna, até 2 linhas depois). */
function valueBelow(lines: PdfLine[], label: string, pick: (s: string) => string | null): string | null {
  for (let i = 0; i < lines.length; i++) {
    const cell = lines[i].cells.find((c) => c.s === label);
    if (!cell) continue;
    for (const l of lines.slice(i + 1, i + 3)) {
      const near = l.cells.filter((c) => Math.abs(c.x - cell.x) <= 30);
      for (const c of near) {
        const v = pick(c.s);
        if (v !== null) return v;
      }
    }
  }
  return null;
}

/**
 * Fatura do cartão Bradesco. Lançamentos com "dd/mm" (sem ano), descrição, cidade e valor; crédito com
 * " -" no fim. Tudo à direita de x = 360 é o quadro de limites e taxas, ignorado.
 */
export function parseBradescoCartao(lines: PdfLine[]): ParsedStatement {
  const dueDate = valueBelow(lines, "Vencimento", (s) => brDate(s));
  const totalText = valueBelow(lines, "Total de fatura", (s) => (parseBRL(s) !== null ? s : null));
  const total = totalText ? parseBRL(totalText) : null;

  const cardLast4: string[] = [];
  let holder: string | null = null;
  for (const l of lines) {
    for (const c of l.cells) {
      const m = CARD.exec(c.s);
      if (m && !cardLast4.includes(m[1])) cardLast4.push(m[1]);
    }
    if (!holder && l.cells.some((c) => c.s === "Cartão") && l.cells.some((c) => CARD.test(c.s))) {
      holder = l.cells[0].s;
    }
  }

  const [dy, dm] = dueDate ? dueDate.split("-").map(Number) : [new Date().getFullYear(), 12];
  const dueIdx = dy * 12 + dm;

  /**
   * Ano da data "dd/mm". A fatura não traz o ano, e a parcela k de n mantém a data da compra, que pode
   * ter mais de um ano. Esperamos a compra perto de (vencimento - k meses) e nunca depois do vencimento.
   */
  const yearOf = (month: number, installmentNo: number) => {
    const target = dueIdx - installmentNo;
    let best = dy;
    let bestDist = Infinity;
    for (let y = dy; y >= dy - 4; y--) {
      const idx = y * 12 + month;
      if (idx > dueIdx) continue;
      const dist = Math.abs(idx - target);
      if (dist < bestDist) {
        best = y;
        bestDist = dist;
      }
    }
    return best;
  };

  const txs: StatementTx[] = [];
  for (const l of lines) {
    const first = l.cells[0];
    const d = first && first.x < 60 ? SHORT_DATE.exec(first.s) : null;
    if (!d) continue;
    const valueCell = l.cells.find((c) => c.x >= 300 && c.x < 350 && parseBRL(c.s) !== null);
    if (!valueCell) continue;
    const v = parseBRL(valueCell.s)!;
    const day = Number(d[1]);
    const month = Number(d[2]);
    const raw = textBetween(l, 60, 195);
    const { description, installment } = splitTrailingInstallment(raw);
    const year = yearOf(month, installment?.no ?? 1);
    txs.push({
      id: `bradesco-cartao-${txs.length}`,
      date: isoDate(year, month, day),
      description: description || "Sem descrição",
      // compra é saída (negativa); o crédito ("1.225,59 -") chega negativo do parseBRL e vira entrada
      amount: v < 0 ? Math.abs(v) : -v,
      installment,
    });
  }

  return { layout: "bradesco-cartao", kind: "cartao", bank: "Bradesco", holder, cardLast4, dueDate, total, txs };
}
