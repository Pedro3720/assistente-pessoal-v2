import type { PdfLine, RawItem } from "./types";
import { groupLines } from "./text";

export const PASSWORD_ERROR = "Este PDF tem senha. Abra no app do banco e salve sem senha.";
export const SCANNED_ERROR = "Este PDF é uma imagem (escaneado) e não dá para ler.";
export const OPEN_ERROR = "Não foi possível abrir este PDF.";

/**
 * Onde começa o PDF de verdade ("%PDF-"). Alguns downloads chegam com lixo antes (uma fatura do Inter
 * veio com 450 KB de zeros), e o pdf.js não abre assim. -1 quando não acha nos primeiros 2 MB.
 */
export function indexOfPdfHeader(buf: Uint8Array): number {
  const limit = Math.min(buf.length - 5, 2 * 1024 * 1024);
  for (let i = 0; i <= limit; i++) {
    if (buf[i] === 0x25 && buf[i + 1] === 0x50 && buf[i + 2] === 0x44 && buf[i + 3] === 0x46 && buf[i + 4] === 0x2d) return i;
  }
  return -1;
}

/** Lê o PDF no navegador com o pdf.js e devolve as linhas de texto. Só roda no cliente. */
export async function extractPdfLines(file: File): Promise<PdfLine[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const buf = new Uint8Array(await file.arrayBuffer());
  const start = indexOfPdfHeader(buf);
  if (start === -1) throw new Error(OPEN_ERROR);
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: buf.subarray(start), isEvalSupported: false, verbosity: 0 }).promise;
  } catch (e) {
    if (e instanceof Error && e.name === "PasswordException") throw new Error(PASSWORD_ERROR);
    throw new Error(OPEN_ERROR);
  }
  const items: RawItem[] = [];
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const content = await (await doc.getPage(p)).getTextContent();
      for (const it of content.items) {
        if ("str" in it && it.str.trim()) items.push({ page: p, x: it.transform[4], y: it.transform[5], s: it.str });
      }
    }
  } catch {
    // página corrompida: mensagem nossa em vez da do pdf.js (em inglês)
    throw new Error(OPEN_ERROR);
  } finally {
    await doc.destroy();
  }
  if (items.length === 0) throw new Error(SCANNED_ERROR);
  return groupLines(items);
}
