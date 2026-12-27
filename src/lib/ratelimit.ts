import "server-only";
import { headers } from "next/headers";
import { UserError } from "@/lib/errors";
import { networkOf, rateKey } from "@/lib/rate-key";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Limite de tentativas, contado no próprio banco (função `rate_hit`, migração 33).
 *
 * FAIL-OPEN: se o contador falhar, libera a ação e registra no log. Uma falha dele não derruba o uso legítimo.
 */
export type LimitName =
  | "login" // senha, por conta e rede
  | "loginNetwork" // senha, pela rede inteira
  | "signup" // cadastro (por rede)
  | "passwordReset" // e-mail de recuperação (por rede)
  | "passwordChange" // troca de senha (por rede)
  | "financeWrite" // escritas de finanças (por usuário)
  | "upload" // envio de imagem (por usuário)
  | "pluggyConnect" // emissão de connect token (por usuário)
  | "pluggySync" // sync manual de um item (por usuário)
  | "panelRead"; // leitura do painel do celular (por rede)

const CONFIG: Record<LimitName, { max: number; seconds: number }> = {
  login: { max: 8, seconds: 900 },
  loginNetwork: { max: 40, seconds: 900 },
  signup: { max: 10, seconds: 3600 },
  passwordReset: { max: 5, seconds: 3600 },
  passwordChange: { max: 10, seconds: 3600 },
  financeWrite: { max: 60, seconds: 60 },
  upload: { max: 20, seconds: 300 },
  // conectar banco é ação rara: teto baixo limita abuso da emissão de token
  pluggyConnect: { max: 10, seconds: 300 },
  pluggySync: { max: 12, seconds: 300 },
  panelRead: { max: 60, seconds: 60 },
};

/** O contador não pode segurar a ação que ele protege. */
const COUNTER_TIMEOUT_MS = 3_000;

const keyOf = (name: LimitName, identifier: string) => rateKey(name, identifier, process.env.SUPABASE_SECRET_KEY ?? "");

/** true = pode seguir. Conta a tentativa antes, para pedidos ao mesmo tempo não passarem do teto. */
export async function rateLimitOk(name: LimitName, identifier: string): Promise<boolean> {
  const { max, seconds } = CONFIG[name];
  try {
    const { data, error } = await createAdminClient(COUNTER_TIMEOUT_MS).rpc("rate_hit", {
      p_key: keyOf(name, identifier),
      p_max: max,
      p_seconds: seconds,
    });
    if (error) throw new Error(error.message);
    return data !== false;
  } catch (e) {
    console.error(`[ratelimit] ${name}:`, e instanceof Error ? e.message : e);
    return true;
  }
}

/** Entrou com a senha certa: zera as tentativas daquela conta naquela rede. */
export async function clearRate(name: LimitName, identifier: string): Promise<void> {
  try {
    await createAdminClient(COUNTER_TIMEOUT_MS).from("rate_limits").delete().eq("key", keyOf(name, identifier));
  } catch {
    /* o prazo vence sozinho */
  }
}

/** Igual ao rateLimitOk, mas lança uma mensagem amigável quando estoura. */
export async function enforceRate(
  name: LimitName,
  identifier: string,
  message = "Muitas tentativas em pouco tempo. Aguarde um instante e tente de novo."
): Promise<void> {
  if (!(await rateLimitOk(name, identifier))) throw new UserError(message);
}

/** A rede de quem pede, pelos cabeçalhos (a Vercel escreve o x-forwarded-for; quem pede não escolhe). */
export async function clientNetwork(): Promise<string> {
  const h = await headers();
  return networkOf(h.get("x-forwarded-for") ?? h.get("x-real-ip"));
}
