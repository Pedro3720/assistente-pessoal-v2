import { shiftMonth } from "@/lib/dates";
import { cycleWindow } from "./billing-cycle";
import { merchantKey } from "./merchant-key";

type Kind = "income" | "expense";

/**
 * Datas das parcelas `no` até `total` de uma compra lida na fatura que vence em `dueDate`.
 * Cada parcela cai no fechamento da fatura que vence (j - no) meses depois, então fica com certeza
 * dentro da janela da fatura certa. Cartão sem ciclo: dia 1 do mês, como `createInstallmentPurchase`.
 */
export function installmentDates(
  card: { closing_day: number | null; due_day: number | null },
  dueDate: string,
  no: number,
  total: number
): string[] {
  const [y, m] = dueDate.split("-").map(Number);
  const out: string[] = [];
  for (let j = no; j <= total; j++) {
    const t = shiftMonth(y, m, j - no);
    const w = cycleWindow(card.closing_day, card.due_day, t.year, t.month);
    out.push(w ? w.end : `${t.year}-${String(t.month).padStart(2, "0")}-01`);
  }
  return out;
}

/** Transação já gravada no destino (conta ou cartão), só com o que a comparação usa. */
export type ExistingTx = {
  id: number;
  amount: number;
  type: Kind;
  occurred_on: string;
  is_transfer: boolean;
  installments: number;
  installment_no: number;
  /** descrição gravada, para achar a compra parecida (pendente que confirmou com outro valor) */
  description?: string;
};

/** Linha lida, do jeito que a comparação precisa. `amount` sempre positivo. */
export type DupCandidate = {
  id: string;
  amount: number;
  type: Kind;
  date: string;
  installment: { no: number; total: number } | null;
  transfer: boolean;
  /** parcela: data em que ela fica gravada (fechamento da fatura), quando o cartão e o vencimento são conhecidos */
  expectedDate?: string | null;
};

const cents = (v: number) => Math.round(Math.abs(v) * 100);
const dayDiff = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

/**
 * Ids das linhas que já existem no destino. Mesmo valor (em centavos) e mesmo tipo, e ainda:
 * parcela com mesmo número e total de parcelas; transferência só contra transferência (e lançamento
 * comum só contra comum); o resto com até 1 dia de diferença. Um para um: cada transação gravada cobre
 * uma linha só. Acha o maior número de pares possível, preferindo o par mais próximo na data (a linha do
 * mesmo dia não perde a transação gravada para a linha do dia seguinte).
 */
export function findDuplicateIds(rows: DupCandidate[], existing: ExistingTx[]): Set<string> {
  const pairs: { r: number; e: number; diff: number }[] = [];
  rows.forEach((r, ri) => {
    existing.forEach((e, ei) => {
      if (e.type !== r.type) return;
      if (r.installment) {
        if (e.installments !== r.installment.total || e.installment_no !== r.installment.no) return;
        // o banco joga o arredondamento numa parcela (1000 em 3x: 333,34 + 333,33 + 333,33), então a
        // parcela gravada pode diferir em até 1 centavo por parcela
        if (Math.abs(cents(e.amount) - cents(r.amount)) > r.installment.total) return;
        // e precisa cair perto da data em que a parcela desta fatura fica, senão é outra compra. A folga
        // de 35 dias cobre a parcela lançada à mão, que fica no dia 1 do mês (createInstallmentPurchase).
        if (r.expectedDate && dayDiff(e.occurred_on, r.expectedDate) > 35) return;
        pairs.push({ r: ri, e: ei, diff: r.expectedDate ? dayDiff(e.occurred_on, r.expectedDate) : 0 });
        return;
      }
      if (cents(e.amount) !== cents(r.amount)) return;
      // lançamento comum não casa com parcela gravada (ela é de outra linha da fatura)
      if (e.installments > 1) return;
      if (r.transfer !== e.is_transfer) return;
      const diff = dayDiff(e.occurred_on, r.date);
      if (diff <= 1) pairs.push({ r: ri, e: ei, diff });
    });
  });
  // Casamento máximo (caminho aumentante): cada linha tenta primeiro a transação mais próxima na data e,
  // se ela já estiver com outra linha, tenta realocar essa outra. Linhas com par mais próximo vão antes.
  const options = rows.map((_, ri) => pairs.filter((p) => p.r === ri).sort((a, b) => a.diff - b.diff || a.e - b.e));
  const owner = new Map<number, number>(); // transação gravada -> linha
  const tryRow = (ri: number, seen: Set<number>): boolean => {
    for (const p of options[ri]) {
      if (seen.has(p.e)) continue;
      seen.add(p.e);
      const cur = owner.get(p.e);
      if (cur === undefined || tryRow(cur, seen)) {
        owner.set(p.e, ri);
        return true;
      }
    }
    return false;
  };
  const order = rows.map((_, ri) => ri).filter((ri) => options[ri].length > 0);
  order.sort((a, b) => options[a][0].diff - options[b][0].diff || a - b);
  for (const ri of order) tryRow(ri, new Set());
  const dup = new Set<string>();
  for (const ri of owner.values()) dup.add(rows[ri].id);
  return dup;
}

/** Linha que pode ser a mesma compra de antes com outro valor (pendente que confirmou). */
export type NearCandidate = { id: string; amount: number; type: Kind; date: string; description: string };

/**
 * Compra parecida já gravada: mesma loja (`merchantKey`), mesmo tipo, até 2 dias e valor até 10% diferente.
 * Ignora as linhas em `taken` (já são "Já existe") e usa cada transação gravada uma vez só.
 * Devolve id da linha -> valor da transação gravada.
 */
export function findNearDuplicates(rows: NearCandidate[], existing: ExistingTx[], taken: Set<string>): Map<string, number> {
  const out = new Map<string, number>();
  const used = new Set<number>();
  for (const r of rows) {
    if (taken.has(r.id)) continue;
    const key = merchantKey(r.description);
    if (!key) continue;
    const hit = existing.find(
      (e) =>
        !used.has(e.id) &&
        !e.is_transfer &&
        e.installments <= 1 &&
        e.type === r.type &&
        e.description !== undefined &&
        merchantKey(e.description) === key &&
        dayDiff(e.occurred_on, r.date) <= 2 &&
        Math.abs(e.amount - r.amount) <= r.amount * 0.1
    );
    if (hit) {
      used.add(hit.id);
      out.set(r.id, hit.amount);
    }
  }
  return out;
}
