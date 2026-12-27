import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { DB_TIMEOUT_MS, timeoutFetch } from "@/lib/timeout-fetch";

type CookieToSet = { name: string; value: string; options: CookieOptions };

/**
 * Cliente Supabase para uso no servidor (Server Components, Server Actions,
 * Route Handlers). Usa a PUBLISHABLE key + os cookies da sessão do usuário,
 * então o RLS é aplicado com a identidade real (auth.uid()).
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { fetch: timeoutFetch(DB_TIMEOUT_MS) },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Chamado de um Server Component (cookies são read-only aqui).
            // O middleware cuida de renovar a sessão — pode ignorar.
          }
        },
      },
    }
  );
}
