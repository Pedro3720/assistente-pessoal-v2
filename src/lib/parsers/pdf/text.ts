import type { PdfLine, RawItem } from "./types";

/**
 * Agrupa os pedaços do pdf.js em linhas: mesma página e altura com até 2 pontos de diferença.
 * Linhas de cima para baixo, pedaços da esquerda para a direita. Pedaços vazios somem.
 */
export function groupLines(items: RawItem[]): PdfLine[] {
  const pages = [...new Set(items.map((i) => i.page))].sort((a, b) => a - b);
  const out: PdfLine[] = [];
  for (const page of pages) {
    const rows: { y: number; cells: { x: number; s: string }[] }[] = [];
    for (const it of items) {
      if (it.page !== page || !it.s.trim()) continue;
      let row = rows.find((r) => Math.abs(r.y - it.y) <= 2);
      if (!row) {
        row = { y: it.y, cells: [] };
        rows.push(row);
      }
      row.cells.push({ x: Math.round(it.x), s: it.s.trim() });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) out.push({ page, cells: r.cells.sort((a, b) => a.x - b.x) });
  }
  return out;
}

/** Texto da linha inteira, pedaços separados por espaço. */
export function lineText(l: PdfLine): string {
  return l.cells.map((c) => c.s).join(" ");
}

/** Texto dos pedaços com x dentro de [min, max). */
export function textBetween(l: PdfLine, min: number, max: number): string {
  return l.cells
    .filter((c) => c.x >= min && c.x < max)
    .map((c) => c.s)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Valor em reais no formato brasileiro. Aceita "1.330,28", "R$ 26,00", "-R$ 26,00", "+ R$ 1.798,92" e
 * "1.225,59 -" (crédito do Bradesco). Devolve null quando o texto não é um valor.
 */
export function parseBRL(raw: string): number | null {
  const t = raw.replace(/\s+/g, " ").trim();
  const m = /^([+-])?\s*(?:R\$)?\s*([+-])?\s*(\d{1,3}(?:\.\d{3})*,\d{2})\s*(-)?$/.exec(t);
  if (!m) return null;
  const v = Number(m[3].replace(/\./g, "").replace(",", "."));
  return m[1] === "-" || m[2] === "-" || m[4] === "-" ? -v : v;
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Número do mês (1 a 12) pelo nome ou abreviação em português ("Dezembro", "jul.", "Março"); null se não for mês. */
export function monthFromName(name: string): number | null {
  const k = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\./g, "")
    .slice(0, 3);
  const i = MESES.indexOf(k);
  return i === -1 ? null : i + 1;
}

/** "AAAA-MM-DD" a partir de números. */
export function isoDate(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** "dd/mm/aaaa" para "AAAA-MM-DD"; null se não for data. */
export function brDate(s: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s.trim());
  return m ? isoDate(Number(m[3]), Number(m[2]), Number(m[1])) : null;
}
