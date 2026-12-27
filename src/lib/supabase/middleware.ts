import { isAuthRetryableFetchError, type AuthError } from "@supabase/supabase-js";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { buildCsp } from "@/lib/csp";
import { AUTH_DOWN, SESSION_ENDED } from "@/lib/errors";
import { DB_TIMEOUT_MS, timeoutFetch } from "@/lib/timeout-fetch";

type CookieToSet = { name: string; value: string; options: CookieOptions };

const SESSION_DEADLINE_MS = 8_000;
const AUTH_PAGES = ["/login", "/cadastro", "/recuperar-senha"];
// Chamadas de máquina, sem cookie de sessão; cada uma confere o próprio segredo e NÃO pode cair no /login:
// /api/cron (pg_cron, CRON_SECRET), /api/painel (TelaDois, chave criada no Perfil), /api/webhooks (Pluggy, segredo próprio).
const PUBLIC_PREFIXES = [...AUTH_PAGES, "/api/auth", "/api/cron", "/api/painel", "/api/webhooks"];

const under = (path: string, prefixes: string[]) => prefixes.some((p) => path === p || path.startsWith(p + "/"));

/** O servidor de login não respondeu, ou respondeu com erro dele: não dá para concluir que a sessão acabou. */
export function isAuthDown(error: AuthError | null): boolean {
  return error !== null && (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500);
}

const UNAVAILABLE = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#05070c"><title>Zênite</title><body style="margin:0;font-family:system-ui,sans-serif;display:grid;place-content:center;min-height:100dvh;padding:24px;text-align:center;color:#fff;background:#05070c"><h1 style="font-size:22px;margin:0 0 8px">O Zênite não respondeu agora</h1><p style="margin:0 0 20px;color:#c3c9d6">Sua conta continua aberta. Tente de novo em instantes.</p><p><a href="" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#fff;color:#0b1220;font-weight:600;text-decoration:none">Tentar de novo</a></p></body></html>`;

/**
 * Renova a sessão a cada request, protege as rotas e põe a CSP com o código da resposta.
 * Sem sessão numa rota não-pública → /login. Com sessão numa página de auth → painel.
 * /redefinir-senha é protegido (exige sessão; a de recuperação serve).
 */
export async function updateSession(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce, process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NODE_ENV !== "production");
  // O Next lê o código neste cabeçalho do pedido e o põe nos scripts dele; o layout usa o x-nonce no script do tema.
  const next = () => {
    const headers = new Headers(request.headers);
    headers.set("Content-Security-Policy", csp);
    headers.set("x-nonce", nonce);
    const res = NextResponse.next({ request: { headers } });
    res.headers.set("Content-Security-Policy", csp);
    return res;
  };
  let response = next();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { fetch: timeoutFetch(DB_TIMEOUT_MS) },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = next();
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  // IMPORTANTE: não coloque lógica entre createServerClient e getUser().
  // O auth-js repete a renovação por uns 25 s quando o login está fora do ar; a pessoa não espera tanto.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const session = await Promise.race([
    supabase.auth.getUser(),
    new Promise<null>((ok) => { timer = setTimeout(() => ok(null), SESSION_DEADLINE_MS); }),
  ]);
  clearTimeout(timer);
  const user = session?.data.user ?? null;

  const path = request.nextUrl.pathname;
  // Leva junto os cookies que o getUser() renovou ou limpou, senão o navegador fica com a sessão velha.
  const finish = (res: NextResponse) => {
    response.cookies.getAll().forEach((cookie) => res.cookies.set(cookie));
    res.headers.set("Content-Security-Policy", csp);
    return res;
  };
  const redirectTo = (pathname: string) => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    url.search = "";
    return finish(NextResponse.redirect(url));
  };

  if (!user && !under(path, PUBLIC_PREFIXES)) {
    const down = session === null || isAuthDown(session.error);
    const headers = { "Cache-Control": "no-store", ...(down ? { "Retry-After": "10" } : {}) };
    // Uma gravação não segue redirecionamento: a tela recebe o motivo em texto puro e fica onde está, com o que foi escrito.
    if (request.method === "POST" && request.headers.has("next-action")) {
      return finish(new NextResponse(down ? AUTH_DOWN : SESSION_ENDED, { status: down ? 503 : 401, headers: { ...headers, "Content-Type": "text/plain" } }));
    }
    // Servidor de login fora do ar não é sessão vencida. Com 503 a Academia abre a cópia guardada no aparelho.
    if (down) {
      if (path.startsWith("/api/")) return finish(NextResponse.json({ error: AUTH_DOWN }, { status: 503, headers }));
      return finish(new NextResponse(UNAVAILABLE, { status: 503, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } }));
    }
    return redirectTo("/login");
  }

  if (user && under(path, AUTH_PAGES)) return redirectTo("/");

  return response;
}
