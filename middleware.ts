import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Aplica em tudo, exceto arquivos estáticos e imagens. Os arquivos do PWA
     * (service worker, manifest, página offline e worker do PDF) também ficam de
     * fora: não precisam de sessão, e sem sessão o sw.js era mandado para /login.
     */
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|offline\\.html|pdf\\.worker\\.min\\.mjs|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
