import { z } from "zod";

export const txTypeSchema = z.enum(["income", "expense"]);

export const transactionInput = z.object({
  description: z.string().trim().min(1, "Descrição obrigatória").max(200),
  amount: z.number().positive("O valor deve ser maior que zero").max(9999999999.99),
  type: txTypeSchema,
  category_id: z.number().int().nullable().default(null),
  bank_id: z.number().int().nullable().default(null),
  card_id: z.number().int().nullable().default(null),
  is_card_payment: z.boolean().default(false),
  occurred_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
});
export type TransactionInput = z.infer<typeof transactionInput>;

export const bankInput = z.object({
  name: z.string().trim().min(1, "Nome obrigatório").max(80),
  icon: z.string().trim().min(1).max(60).default("landmark"),
  opening_balance: z.number().min(-9999999999.99).max(9999999999.99).default(0),
});
export type BankInput = z.infer<typeof bankInput>;

export const cardInput = z.object({
  name: z.string().trim().min(1, "Nome obrigatório").max(80),
  bank_id: z.number().int().nullable().default(null),
  credit_limit: z.number().min(0).max(9999999999.99).default(0),
  opening_invoice: z.number().min(0).max(9999999999.99).default(0),
  closing_day: z.number().int().min(1).max(31).nullable().default(null),
  due_day: z.number().int().min(1).max(31).nullable().default(null),
  color: z.string().max(40).default("#3b82f6"),
  network: z.enum(["visa", "mastercard", "elo", "amex", "hipercard"]).nullable().optional(),
  holder: z.string().trim().max(60).nullable().optional(),
  last4: z.string().regex(/^[0-9]{4}$/, "Informe os quatro últimos dígitos").nullable().optional(),
  tier: z.enum(["standard", "gold", "platinum", "black"]).nullable().optional(),
});
export type CardInput = z.infer<typeof cardInput>;

export const categoryInput = z.object({
  name: z.string().trim().min(1, "Nome obrigatório").max(80),
  icon: z.string().trim().min(1).max(60).default("tag"),
  kind: txTypeSchema,
});
export type CategoryInput = z.infer<typeof categoryInput>;

export const installmentInput = transactionInput.extend({
  installments: z.number().int().min(1).max(48).default(1),
});
export type InstallmentInput = z.infer<typeof installmentInput>;

export const transferInput = z
  .object({
    description: z.string().trim().min(1, "Descrição obrigatória").max(200),
    amount: z.number().positive("O valor deve ser maior que zero").max(9999999999.99),
    from_bank_id: z.number().int(),
    to_bank_id: z.number().int(),
    occurred_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  })
  .refine((v) => v.from_bank_id !== v.to_bank_id, {
    message: "Escolha contas diferentes",
    path: ["to_bank_id"],
  });
export type TransferInput = z.infer<typeof transferInput>;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
  .refine((s) => {
    const [y, m, d] = s.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, "Data inválida");

export const billInput = z.object({
  description: z.string().trim().min(1, "Descrição obrigatória").max(120),
  amount: z.number().positive("O valor deve ser maior que zero").max(9999999999.99),
  type: txTypeSchema,
  category_id: z.number().int().nullable().default(null),
  bank_id: z.number().int().nullable().default(null),
  card_id: z.number().int().nullable().default(null),
  repeat: z.enum(["once", "monthly", "yearly"]).default("monthly"),
  due_date: isoDate,
  active: z.boolean().default(true),
});
export type BillInput = z.infer<typeof billInput>;

/** Texto de regra digitado pelo usuário (normalizado depois por normalizeText). */
export const rulePatternInput = z.string().trim().min(2, "Texto da regra muito curto").max(60);

export const periodParam = isoDate;

// ─── Importação de extrato e fatura (Onda 28) ────────────
const importDate = isoDate;
const importDesc = z.string().trim().min(1, "Descrição obrigatória").max(200);
const importMoney = z
  .number()
  .positive("O valor deve ser maior que zero")
  .max(9999999999.99)
  // arredondar para 2 casas e voltar a número devolve o mesmo valor só quando ele já tinha até 2 casas
  .refine((v) => Number(v.toFixed(2)) === v, "Valor com mais de 2 casas decimais");
const importCat = z.number().int().positive().nullable();
const importId = z.number().int().positive();

/** Uma linha da importação. Ver `importStatement` em `src/lib/actions/import.ts`. */
export const importRowInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("normal"), description: importDesc, amount: importMoney, type: txTypeSchema, date: importDate, categoryId: importCat, reviewed: z.boolean() }),
  z.object({
    kind: z.literal("installment"),
    description: importDesc,
    amount: importMoney,
    date: importDate,
    categoryId: importCat,
    reviewed: z.boolean(),
    no: z.number().int().min(1).max(99),
    total: z.number().int().min(1).max(99),
  }),
  z.object({ kind: z.literal("transfer"), amount: importMoney, date: importDate, direction: z.enum(["out", "in"]), otherBankId: importId }),
  z.object({ kind: z.literal("card_payment"), description: importDesc, amount: importMoney, date: importDate, cardId: importId }),
  z.object({ kind: z.literal("card_cash"), amount: importMoney, date: importDate, cardId: importId.nullable(), bankId: importId.nullable() }),
  z.object({ kind: z.literal("card_expense"), description: importDesc, amount: importMoney, date: importDate, categoryId: importCat, reviewed: z.boolean(), cardId: importId }),
]).superRefine((r, ctx) => {
  if (r.kind === "card_cash" && (r.cardId === null) === (r.bankId === null)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Escolha o cartão ou a conta do Pix no crédito", path: ["cardId"] });
  }
  if (r.kind === "installment" && (r.total < 2 || r.no > r.total)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Parcela inválida", path: ["no"] });
  }
});
export type ImportRowInput = z.infer<typeof importRowInput>;

export const importStatementInput = z.object({
  bankId: importId.nullable(),
  cardId: importId.nullable(),
  dueDate: importDate.nullable(),
  rows: z.array(importRowInput).min(1, "Nada para importar").max(500),
  /** fechamento e vencimento lidos no print da fatura, gravados no cartão antes das parcelas */
  cardCycle: z.object({ closingDay: z.number().int().min(1).max(31), dueDay: z.number().int().min(1).max(31) }).nullable().optional(),
});

/** Conferência da importação: fatura de um vencimento ou saldo da conta num dia. */
export const reconcileInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("card"), cardId: importId, closingDay: z.number().int().min(1).max(31), dueDay: z.number().int().min(1).max(31), dueDate: importDate }),
  z.object({ kind: z.literal("bank"), bankId: importId, date: importDate }),
]);

export const importRangeInput = z.object({
  bankId: importId.nullable(),
  cardId: importId.nullable(),
  from: importDate,
  to: importDate,
}).refine((v) => v.from <= v.to, { message: "Período inválido", path: ["to"] });
