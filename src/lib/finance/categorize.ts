import { normalizeText } from "./text";
import { matchRule } from "./rules";
import { merchantKey } from "./merchant-key";

type Kind = "income" | "expense";

export type CategorySource = "rule" | "history" | "keyword" | "none";

/** Uso de uma categoria para uma chave de loja no histórico. */
export type HistoryEntry = { categoryId: number; type: Kind; count: number; last: string };

export type CategorizeContext = {
  rules: { pattern: string; category_id: number }[];
  /** chave de `merchantKey` para os usos de categoria daquela loja */
  history: Record<string, HistoryEntry[]>;
  categories: { id: number; name: string; kind: Kind }[];
};

/** Palavras da lista fixa: última tentativa, sempre tratada como sugestão a revisar. */
const KEYWORDS: [keyword: string, category: string, type: Kind][] = [
  ["supermercado", "Alimentação", "expense"],
  ["mercado", "Alimentação", "expense"],
  ["padaria", "Alimentação", "expense"],
  ["restaurante", "Alimentação", "expense"],
  ["lanchonete", "Alimentação", "expense"],
  ["ifood", "Alimentação", "expense"],
  ["rappi", "Alimentação", "expense"],
  ["acougue", "Alimentação", "expense"],
  ["hortifruti", "Alimentação", "expense"],
  ["uber", "Transporte", "expense"],
  ["99app", "Transporte", "expense"],
  ["99 pop", "Transporte", "expense"],
  ["cabify", "Transporte", "expense"],
  ["posto", "Transporte", "expense"],
  ["gasolina", "Transporte", "expense"],
  ["combustivel", "Transporte", "expense"],
  ["estacionamento", "Transporte", "expense"],
  ["pedagio", "Transporte", "expense"],
  ["aluguel", "Moradia", "expense"],
  ["condominio", "Moradia", "expense"],
  ["iptu", "Moradia", "expense"],
  ["energia", "Moradia", "expense"],
  ["enel", "Moradia", "expense"],
  ["internet", "Moradia", "expense"],
  ["vivo", "Moradia", "expense"],
  ["claro", "Moradia", "expense"],
  ["farmacia", "Saúde", "expense"],
  ["drogaria", "Saúde", "expense"],
  ["hospital", "Saúde", "expense"],
  ["clinica", "Saúde", "expense"],
  ["unimed", "Saúde", "expense"],
  ["academia", "Saúde", "expense"],
  ["faculdade", "Educação", "expense"],
  ["escola", "Educação", "expense"],
  ["mensalidade", "Educação", "expense"],
  ["curso", "Educação", "expense"],
  ["cinema", "Lazer", "expense"],
  ["shopping", "Lazer", "expense"],
  ["netflix", "Assinaturas", "expense"],
  ["spotify", "Assinaturas", "expense"],
  ["amazon prime", "Assinaturas", "expense"],
  ["disney", "Assinaturas", "expense"],
  ["salario", "Salário", "income"],
  ["vencimento", "Salário", "income"],
  ["rendimento", "Investimentos", "income"],
  ["rentab", "Investimentos", "income"],
  ["dividendo", "Investimentos", "income"],
  ["resgate", "Investimentos", "income"],
];

const CARD_PAYMENT = ["pagamento de fatura", "pagamento fatura", "pagto fatura", "pagamento cartao", "pag cartao", "fatura cartao"];

/** A palavra aparece no começo de alguma palavra da descrição ("uber" bate em "UberRides"). */
function hasWord(desc: string, keyword: string): boolean {
  return ` ${normalizeText(desc)}`.includes(` ${normalizeText(keyword)}`);
}

/** Texto de pagamento de fatura de cartão ("PAGTO FATURA", "Pagamento cartão"...). */
export function isCardPaymentText(desc: string): boolean {
  return CARD_PAYMENT.some((k) => hasWord(desc, k));
}

/**
 * Categoria sugerida e de onde ela veio, em ordem de certeza: regra do usuário, histórico (categoria do
 * mesmo tipo mais usada para a mesma loja; empate vai para a usada por último), lista fixa de palavras.
 * Sem nada, `{ categoryId: null, source: "none" }`.
 */
export function suggestCategory(desc: string, type: Kind, ctx: CategorizeContext): { categoryId: number | null; source: CategorySource } {
  const kindOf = (id: number) => ctx.categories.find((c) => c.id === id)?.kind;

  const ruled = matchRule(desc, ctx.rules.filter((r) => kindOf(r.category_id) === type));
  if (ruled !== null) return { categoryId: ruled, source: "rule" };

  const key = merchantKey(desc);
  // só categorias que ainda existem e são do mesmo tipo
  const uses = key ? (ctx.history[key] ?? []).filter((h) => h.type === type && kindOf(h.categoryId) === type) : [];
  if (uses.length > 0) {
    const best = [...uses].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last))[0];
    return { categoryId: best.categoryId, source: "history" };
  }

  for (const [kw, name, kwType] of KEYWORDS) {
    if (kwType !== type || !hasWord(desc, kw)) continue;
    const cat = ctx.categories.find((c) => c.kind === type && c.name === name);
    if (cat) return { categoryId: cat.id, source: "keyword" };
  }
  return { categoryId: null, source: "none" };
}

/**
 * Histórico por loja a partir de lançamentos já categorizados: para cada `merchantKey`, quantas vezes
 * cada categoria foi usada (por tipo) e a data mais recente.
 */
export function buildHistory(
  rows: { description: string; type: Kind; category_id: number | null; occurred_on: string }[]
): Record<string, HistoryEntry[]> {
  const out: Record<string, HistoryEntry[]> = {};
  for (const r of rows) {
    if (r.category_id === null) continue;
    const key = merchantKey(r.description);
    if (!key) continue;
    const list = (out[key] ??= []);
    const e = list.find((h) => h.categoryId === r.category_id && h.type === r.type);
    if (e) {
      e.count += 1;
      if (r.occurred_on > e.last) e.last = r.occurred_on;
    } else {
      list.push({ categoryId: r.category_id, type: r.type, count: 1, last: r.occurred_on });
    }
  }
  return out;
}
