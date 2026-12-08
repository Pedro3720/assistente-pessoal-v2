import type { ParsedStatement, PdfLine, StatementTx } from "./types";
import { brDate, isoDate, lineText, monthFromName, parseBRL, textBetween } from "./text";

const DATE = /^(\d{1,2}) de ([A-Za-zÀ-ú]+)\.? (\d{4})$/;
const CARD = /^\d{4}\*{4}(\d{4})$/;
const PARCELA = /\(\s*Parcela\s+(\d+)\s+de\s+(\d+)\s*\)/i;

/**
 * Fatura do cartão Inter. Só as páginas de "Despesas da fatura": data "08 de jul. 2026", descrição com
 * "(Parcela 05 de 12)" quando parcelada, coluna "Beneficiário" ("-") e valor "R$ 185,69" (crédito com
 * "+ R$"). A seção "Próxima fatura" é ignorada.
 */
export function parseInterCartao(lines: PdfLine[]): ParsedStatement {
  let dueDate: string | null = null;
  for (let i = 0; i < lines.length && !dueDate; i++) {
    const label = lines[i].cells.find((c) => c.s === "Data de Vencimento");
    if (!label) continue;
    for (const l of lines.slice(i, i + 3)) {
      const c = l.cells.find((c) => Math.abs(c.x - label.x) <= 30 && brDate(c.s));
      if (c) {
        dueDate = brDate(c.s);
        break;
      }
    }
  }

  const totalLine = lines.find((l) => l.cells[0]?.s === "Fatura atual");
  const total = totalLine ? parseBRL(totalLine.cells.slice(1).map((c) => c.s).join(" ")) : null;

  const cardLast4: string[] = [];
  let holder: string | null = null;
  lines.forEach((l, i) => {
    if (/^CARTÃO$/i.test(l.cells[0]?.s ?? "")) {
      const m = CARD.exec(l.cells[1]?.s ?? "");
      if (m && !cardLast4.includes(m[1])) cardLast4.push(m[1]);
    }
    // cabeçalho de página: nome do titular numa linha, cartão e vencimento na seguinte
    if (!holder && i > 0 && CARD.test(l.cells[0]?.s ?? "") && l.cells.some((c) => brDate(c.s))) {
      const name = lineText(lines[i - 1]).trim();
      if (/^[A-ZÀ-Ú ]{5,}$/.test(name)) holder = name;
    }
  });

  const txs: StatementTx[] = [];
  let inSection = false;
  for (const l of lines) {
    const text = lineText(l);
    if (text.includes("Despesas da fatura")) inSection = true;
    if (text.includes("Próxima fatura")) inSection = false;
    if (!inSection) continue;
    const first = l.cells[0];
    const d = first && first.x < 60 ? DATE.exec(first.s) : null;
    if (!d) continue;
    const month = monthFromName(d[2]);
    const valueCell = l.cells.find((c) => c.x >= 370 && parseBRL(c.s) !== null);
    if (!month || !valueCell) continue;
    const v = parseBRL(valueCell.s)!;
    let description = textBetween(l, 60, 290);
    let installment: StatementTx["installment"] = null;
    const p = PARCELA.exec(description);
    if (p) {
      const no = Number(p[1]);
      const total = Number(p[2]);
      if (total >= 2 && no >= 1 && no <= total) installment = { no, total };
      description = description.replace(PARCELA, "").replace(/\s+/g, " ").trim();
    }
    // "+ R$" marca crédito; o "+" pode vir no mesmo pedaço do valor ou num pedaço só dele, logo antes.
    const vi = l.cells.indexOf(valueCell);
    const isCredit = /^\+/.test(valueCell.s.trim()) || (vi > 0 && l.cells[vi - 1].s.trim() === "+" && l.cells[vi - 1].x >= 360);
    txs.push({
      id: `inter-cartao-${txs.length}`,
      date: isoDate(Number(d[3]), month, Number(d[1])),
      description: description || "Sem descrição",
      amount: isCredit ? Math.abs(v) : -Math.abs(v),
      installment,
    });
  }

  return { layout: "inter-cartao", kind: "cartao", bank: "Inter", holder, cardLast4, dueDate, total, txs };
}
