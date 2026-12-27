/**
 * Mensagens de erro que chegam à tela. Em produção o Next troca o texto de um erro lançado numa action por uma frase em
 * inglês, mas entrega o `digest` como veio: a mensagem escrita para a pessoa viaja nele.
 */
const MARK = "ZENITE:";

/** Erro com texto feito para a pessoa ler. Qualquer outro erro vira a frase padrão da tela. */
export class UserError extends Error {
  digest: string;
  constructor(message: string) {
    super(message);
    this.name = "UserError";
    this.digest = MARK + message;
  }
}

/** Respostas do middleware a uma gravação que não pode seguir; o Next entrega o texto ao `catch` da tela. */
export const SESSION_ENDED = "Sua sessão acabou. Recarregue a página e entre de novo: o que você escreveu fica guardado.";
export const AUTH_DOWN = "O servidor não respondeu agora. Nada foi perdido: tente de novo em instantes.";
export const OFFLINE = "Sem conexão agora. O que você escreveu continua aqui: tente de novo quando a internet voltar.";

/** A gravação não chegou ao servidor (sem internet ou servidor fora do ar): dá para tentar de novo igual. */
export function isConnectionError(e: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  if (!(e instanceof Error)) return false;
  return (
    e.message === AUTH_DOWN ||
    e.name === "TimeoutError" ||
    (e instanceof TypeError && /fetch|network|load failed|connection/i.test(e.message))
  );
}

export function errorText(e: unknown, fallback: string): string {
  if (!(e instanceof Error)) return fallback;
  const digest = (e as { digest?: unknown }).digest;
  if (typeof digest === "string") return digest.startsWith(MARK) ? digest.slice(MARK.length) : fallback;
  if (e.message === AUTH_DOWN || e.message === SESSION_ENDED) return e.message;
  if (isConnectionError(e)) return OFFLINE;
  if (e.message.startsWith("An unexpected response")) return fallback;
  return e.message || fallback;
}
