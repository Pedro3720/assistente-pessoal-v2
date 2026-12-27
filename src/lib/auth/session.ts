import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth/user";
import { SESSION_ENDED, UserError } from "@/lib/errors";

/**
 * Guard de sessão único e reutilizável para Server Actions que mutam dados.
 * Cria o client do servidor (RLS aplicado com a identidade real, auth.uid()) e
 * exige um usuário autenticado. Lança se não houver sessão.
 *
 * Substitui os ctx() que antes eram copiados em cada arquivo de actions.
 * O tipo de retorno é inferido (mesmo formato { supabase, userId } de antes),
 * com o objeto `user` a mais para quem precisar (ex.: e-mail).
 */
export async function requireUser() {
  const [supabase, user] = await Promise.all([createClient(), getAuthUser()]);
  if (!user) throw new UserError(SESSION_ENDED);
  return { supabase, user, userId: user.id };
}
