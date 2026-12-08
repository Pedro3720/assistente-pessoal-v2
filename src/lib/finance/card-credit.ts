/**
 * Estorno no cartão (Onda 28b): crédito que a loja devolve na fatura. Não tem coluna própria: é uma
 * entrada ligada a um cartão. O formulário nunca grava entrada em cartão por outro motivo e
 * transferência nunca tem cartão, então "entrada + cartão" só pode ser estorno.
 */
export function isCardCredit(t: { type: string; card_id: number | null }): boolean {
  return t.type === "income" && t.card_id != null;
}

/** Tipo de categoria que o lançamento usa. O estorno usa categoria de despesa (a da compra). */
export function categoryKindOf(t: { type: "income" | "expense"; card_id: number | null }): "income" | "expense" {
  return isCardCredit(t) ? "expense" : t.type;
}
