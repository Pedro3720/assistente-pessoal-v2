import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { shiftMonth } from "@/lib/dates";
import { occurrenceDate, isPaymentCandidate, monthStart, type TxForMatch } from "./bills";
import type { Bill } from "@/types/finance";

/**
 * Pago automático (Onda 25): depois de gravar lançamentos, liga cada um à ocorrência em aberto de
 * uma conta a pagar ou receber quando ele é o ÚNICO candidato dela (ver isPaymentCandidate).
 * Nunca derruba quem salvou: qualquer erro (inclusive tabela ainda não criada) devolve 0.
 */
export async function autoLinkBills(db: SupabaseClient, userId: string, txIds: number[]): Promise<number> {
  if (txIds.length === 0) return 0;
  try {
    const { data: txData, error: txErr } = await db
      .from("transactions")
      .select("id,description,amount,type,occurred_on,is_transfer,is_card_payment")
      .eq("user_id", userId)
      .in("id", txIds);
    if (txErr || !txData?.length) return 0;
    const txs = txData as TxForMatch[];

    const { data: billData, error: billErr } = await db.from("bills").select("*").eq("user_id", userId);
    if (billErr || !billData?.length) return 0;
    const bills = billData as Bill[];

    // meses tocados: o de cada lançamento e os vizinhos (7 dias podem cruzar a virada do mês)
    const months = new Map<string, { year: number; month: number }>();
    for (const t of txs) {
      const [y, m] = t.occurred_on.split("-").map(Number);
      for (const off of [-1, 0, 1]) {
        const ym = shiftMonth(y, m, off);
        months.set(`${ym.year}-${ym.month}`, ym);
      }
    }
    const periods = [...months.values()].map(({ year, month }) => `${year}-${String(month).padStart(2, "0")}`);
    const minPeriod = `${periods.sort()[0]}-01`;

    const { data: payData, error: payErr } = await db
      .from("bill_payments")
      .select("bill_id,period,transaction_id")
      .eq("user_id", userId)
      .gte("period", minPeriod);
    if (payErr) return 0;
    const paid = new Set((payData ?? []).map((p) => `${p.bill_id}|${String(p.period).slice(0, 7)}`));
    const usedTx = new Set((payData ?? []).map((p) => p.transaction_id).filter((v): v is number => v != null));

    const inserts: { user_id: string; bill_id: number; period: string; transaction_id: number; auto: boolean }[] = [];
    for (const { year, month } of months.values()) {
      for (const b of bills) {
        const date = occurrenceDate(b, year, month);
        if (!date || paid.has(`${b.id}|${date.slice(0, 7)}`)) continue;
        const occ = { description: b.description, amount: Number(b.amount), type: b.type, date };
        const cands = txs.filter((t) => !usedTx.has(t.id) && isPaymentCandidate(occ, t));
        if (cands.length !== 1) continue;
        inserts.push({ user_id: userId, bill_id: b.id, period: monthStart(date), transaction_id: cands[0].id, auto: true });
        paid.add(`${b.id}|${date.slice(0, 7)}`);
        usedTx.add(cands[0].id);
      }
    }
    if (inserts.length === 0) return 0;
    const { error } = await db
      .from("bill_payments")
      .upsert(inserts, { onConflict: "bill_id,period", ignoreDuplicates: true });
    return error ? 0 : inserts.length;
  } catch {
    return 0;
  }
}
