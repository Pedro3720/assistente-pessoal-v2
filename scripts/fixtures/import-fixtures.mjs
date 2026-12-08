// Dados inventados para os testes da importação (nunca dados reais do dono).

/** Monta PdfLine[] a partir de "texto@x | texto@x", uma string por linha. */
export function L(page, ...rows) {
  return rows.map((r) => ({
    page,
    cells: r.split(" | ").map((p) => {
      const at = p.lastIndexOf("@");
      return { s: p.slice(0, at), x: Number(p.slice(at + 1)) };
    }),
  }));
}
