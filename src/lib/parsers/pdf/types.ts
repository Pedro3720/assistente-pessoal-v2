/** Um pedaço de texto do PDF e a posição horizontal dele (pontos, arredondado). */
export type PdfCell = { x: number; s: string };

/** Uma linha do PDF: pedaços na mesma altura, da esquerda para a direita. */
export type PdfLine = { page: number; cells: PdfCell[] };

/** Pedaço cru vindo do pdf.js, antes de agrupar em linhas. */
export type RawItem = { page: number; x: number; y: number; s: string };

export type StatementLayout = "bradesco-conta" | "inter-conta" | "bradesco-cartao" | "inter-cartao";

/** Um lançamento lido. `amount` positivo é entrada (ou crédito no cartão), negativo é saída (ou compra). */
export type StatementTx = {
  id: string;
  date: string; // AAAA-MM-DD
  description: string;
  amount: number;
  installment: { no: number; total: number } | null;
};

export type ParsedStatement = {
  layout: StatementLayout | "arquivo";
  kind: "conta" | "cartao";
  bank: "Bradesco" | "Inter" | null;
  holder: string | null;
  cardLast4: string[];
  dueDate: string | null;
  total: number | null;
  txs: StatementTx[];
};
