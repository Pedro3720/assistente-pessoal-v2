import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/**
 * Usuário logado, conferido no servidor de auth (getUser, não getClaims) uma
 * vez só por requisição. Layout, página, getProfile e requireUser chamam isto;
 * o cache() do React faz todos dividirem a mesma resposta em vez de perguntar
 * de novo em fila (cada pergunta é uma ida ao Supabase, e perguntas demais
 * esbarram no limite de requisições do Supabase Auth).
 */
export const getAuthUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});
