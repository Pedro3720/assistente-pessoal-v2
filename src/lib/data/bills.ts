import { createClient } from "@/lib/supabase/server";
import { monthBounds } from "@/lib/dates";
import { billOccurrences } from "@/lib/finance/bills";
import type { Bill, BillOccurrence, BillPayment } from "@/types/finance";

/**
 * Contas a pagar e receber e as ocorrências delas no mês visto (sem as faturas, que a página monta
 * a partir dos cartões). Fallback vazio se as tabelas ainda não existirem.
 */
export async function getBillsMonth(
  year: number,
  month: number,
  today: string
): Promise<{ bills: Bill[]; occurrences: BillOccurrence[] }> {
  const supabase = await createClient();
  const { start, end } = monthBounds(year, month);
  const [billsRes, paysRes] = await Promise.all([
    supabase.from("bills").select("*").order("description"),
    supabase
      .from("bill_payments")
      .select("id,bill_id,period,transaction_id,auto")
      .gte("period", start)
      .lte("period", end),
  ]);
  if (billsRes.error || paysRes.error) return { bills: [], occurrences: [] };
  const bills = ((billsRes.data ?? []) as Bill[]).map((b) => ({ ...b, amount: Number(b.amount) }));
  const payments = (paysRes.data ?? []) as BillPayment[];
  return { bills, occurrences: billOccurrences(bills, payments, year, month, today) };
}
