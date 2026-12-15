import { z } from "zod";
import type { ParsedStatement, StatementLayout, StatementTx } from "@/lib/parsers/pdf/types";
import { addDaysISO } from "@/lib/dates";
import { normalizeText } from "@/lib/finance/text";

const TELAS = ["inter-conta", "inter-cartao", "bradesco-conta", "bradesco-cartao"] as const;
const dateText = z.string().trim().regex(/^\d{1,2}\/\d{1,2}(\/\d{4})?$/, "data inválida");
const money = z.number().finite();

const lancamento = z.object({
  data: dateText,
  descricao: z.string().trim().min(1).max(200),
  valor: money.refine((v) => v !== 0, "valor zero"),
  parcela: z.string().trim().regex(/^\d{1,2}\/\d{1,2}$/).nullable().optional(),
  pendente: z.boolean().nullable().optional(),
  categoria_banco: z.string().trim().max(60).nullable().optional(),
  tipo: z.literal("pix_credito").nullable().optional(),
});

const bloco = z.object({
  tela: z.enum(TELAS),
  final_cartao: z.string().trim().regex(/^\d{4}$/).nullable().optional(),
  titular: z.string().trim().max(120).nullable().optional(),
  fatura: z
    .object({ vencimento: dateText.nullable().optional(), melhor_dia: dateText.nullable().optional(), total: money.nullable().optional() })
    .nullable()
    .optional(),
  saldos: z.array(z.object({ data: dateText, saldo: money })).optional(),
  lancamentos: z.array(z.unknown()),
});

const leitura = z.object({ zenite: z.literal(1), blocos: z.array(z.unknown()) });

const NOT_READING = "Esse texto não é uma leitura do Claude no formato do Zênite.";

/** Primeiro objeto JSON do texto que tem a chave "zenite" (aceita cercas de código e texto em volta). */
function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  if (start === -1) throw new Error(NOT_READING);
  for (let end = text.lastIndexOf("}"); end > start; end = text.lastIndexOf("}", end - 1)) {
    try {
      const v = JSON.parse(text.slice(start, end + 1));
      if (v && typeof v === "object" && "zenite" in v) return v;
    } catch {
      // tenta um fechamento anterior
    }
  }
  throw new Error(NOT_READING);
}

const pad = (n: number) => String(n).padStart(2, "0");
const validDay = (y: number, m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate();

/** "13/12/2026" vira ISO; "13/12" ganha o ano que deixa a data mais recente sem passar de `limit`. */
function toISO(text: string, limit: string): string | null {
  const [d, m, y] = text.split("/").map(Number);
  if (y) return validDay(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null;
  const ly = Number(limit.slice(0, 4));
  for (const year of [ly, ly - 1]) {
    if (!validDay(year, m, d)) continue;
    const iso = `${year}-${pad(m)}-${pad(d)}`;
    if (iso <= limit) return iso;
  }
  return null;
}

/** Vencimento "12/01": o primeiro ano em que ele fica depois da compra mais nova do bloco. */
function dueISO(text: string, newest: string): string | null {
  const [d, m, y] = text.split("/").map(Number);
  if (y) return validDay(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null;
  const ny = Number(newest.slice(0, 4));
  for (const year of [ny, ny + 1]) {
    if (!validDay(year, m, d)) continue;
    const iso = `${year}-${pad(m)}-${pad(d)}`;
    if (iso > newest) return iso;
  }
  return null;
}

/** Leitura do Claude em blocos, no mesmo formato que o PDF entrega. `today` em AAAA-MM-DD. */
export function parseReading(text: string, today: string): ParsedStatement[] {
  const root = leitura.safeParse(extractJson(text));
  if (!root.success) throw new Error(NOT_READING);
  if (root.data.blocos.length === 0) throw new Error("A leitura não tem nenhum bloco.");
  const limit = addDaysISO(today, 1);

  return root.data.blocos.map((raw, bi) => {
    const where = `bloco ${bi + 1}`;
    const b = bloco.safeParse(raw);
    if (!b.success) throw new Error(`${NOT_READING} Problema no ${where}: ${b.error.issues[0]?.message ?? "formato"}.`);
    const blk = b.data;
    const isCard = blk.tela.endsWith("cartao");
    const txs: StatementTx[] = [];
    blk.lancamentos.forEach((rawTx, ti) => {
      const place = `${where}, lançamento ${ti + 1}`;
      const l = lancamento.safeParse(rawTx);
      if (!l.success) throw new Error(`Problema no ${place}: ${l.error.issues[0]?.message ?? "formato"}.`);
      const t = l.data;
      if (normalizeText(t.descricao).startsWith("saldo anterior")) return;
      const date = toISO(t.data, limit);
      if (!date) throw new Error(`Problema no ${place}: data inválida (${t.data}).`);
      const [no, total] = t.parcela ? t.parcela.split("/").map(Number) : [0, 0];
      txs.push({
        id: `c${bi}-${ti}`,
        date,
        description: t.descricao,
        amount: Math.round(t.valor * 100) / 100,
        installment: t.parcela && total >= 2 && no >= 1 && no <= total ? { no, total } : null,
        pending: t.pendente === true,
        bankCategory: t.categoria_banco ?? null,
        cardCash: t.tipo === "pix_credito",
      });
    });
    if (txs.length === 0) throw new Error(`O ${where} não tem lançamentos.`);

    const newest = txs.map((t) => t.date).sort().at(-1)!;
    const venc = isCard && blk.fatura?.vencimento ? dueISO(blk.fatura.vencimento, newest) : null;
    let cycle: ParsedStatement["cycle"] = null;
    if (isCard && blk.fatura?.vencimento && blk.fatura?.melhor_dia) {
      const best = Number(blk.fatura.melhor_dia.split("/")[0]);
      const due = Number(blk.fatura.vencimento.split("/")[0]);
      if (best >= 1 && best <= 31 && due >= 1 && due <= 31) cycle = { closingDay: best === 1 ? 31 : best - 1, dueDay: due };
    }
    const balances = (blk.saldos ?? [])
      .map((s) => ({ date: toISO(s.data, limit), balance: s.saldo }))
      .filter((s): s is { date: string; balance: number } => s.date !== null);

    return {
      layout: blk.tela as StatementLayout,
      kind: isCard ? "cartao" : "conta",
      bank: blk.tela.startsWith("inter") ? "Inter" : "Bradesco",
      holder: blk.titular ?? null,
      cardLast4: blk.final_cartao ? [blk.final_cartao] : [],
      dueDate: venc,
      total: isCard ? blk.fatura?.total ?? null : null,
      txs,
      cycle,
      balances,
    };
  });
}
