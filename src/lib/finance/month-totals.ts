import { isCardCredit } from "./card-credit";

type TotalsTx = { amount: number; type: string; card_id: number | null; is_transfer: boolean; is_card_payment: boolean };

/**
 * "Entrou" e "Saiu" do mês. Só a compra conta como gasto (Onda 25): transferência e pagamento de
 * fatura ficam de fora. O estorno no cartão (Onda 28b) não é entrada: ele abate o gasto, e o
 * "Saiu" nunca fica negativo.
 */
export function monthTotals(txs: TotalsTx[]): { income: number; expense: number; balance: number } {
  let income = 0;
  let spent = 0;
  let refunds = 0;
  for (const t of txs) {
    if (t.is_transfer || t.is_card_payment) continue;
    const v = Number(t.amount) || 0;
    if (isCardCredit(t)) refunds += v;
    else if (t.type === "income") income += v;
    else if (t.type === "expense") spent += v;
  }
  const expense = Math.max(spent - refunds, 0);
  return { income, expense, balance: income - expense };
}
