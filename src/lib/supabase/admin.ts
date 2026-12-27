import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DB_TIMEOUT_MS, timeoutFetch } from "@/lib/timeout-fetch";

/**
 * Cliente Supabase com a SERVICE ROLE: IGNORA o RLS. Use SOMENTE no servidor
 * e SEMPRE atrás de assertAdmin(), de um segredo ou com o dono conferido. Nunca importar em client component.
 */
export function createAdminClient(timeoutMs = DB_TIMEOUT_MS): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: timeoutFetch(timeoutMs) } }
  );
}
