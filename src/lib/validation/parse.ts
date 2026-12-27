import { z, type ZodTypeAny } from "zod";
import { UserError } from "@/lib/errors";

/** Frases em português para as regras sem mensagem própria (o padrão do zod é em inglês). */
const ptBR: z.ZodErrorMap = (issue) => {
  switch (issue.code) {
    case z.ZodIssueCode.too_big:
      return { message: issue.type === "string" ? `Texto muito longo (até ${issue.maximum} caracteres).` : issue.type === "array" ? `No máximo ${issue.maximum} itens.` : `Valor acima do permitido (${issue.maximum}).` };
    case z.ZodIssueCode.too_small:
      return { message: issue.type === "string" ? "Preencha o campo." : issue.type === "array" ? "Escolha pelo menos um item." : `Valor abaixo do permitido (${issue.minimum}).` };
    default:
      return { message: "Dados inválidos. Confira os campos e tente de novo." };
  }
};

/** Valida o que chegou da tela. Fora da regra, lança a primeira mensagem em português. */
export function parseInput<T extends ZodTypeAny>(schema: T, raw: unknown): z.output<T> {
  const r = schema.safeParse(raw, { errorMap: ptBR });
  if (!r.success) throw new UserError(r.error.issues[0]?.message ?? "Dados inválidos.");
  return r.data;
}
