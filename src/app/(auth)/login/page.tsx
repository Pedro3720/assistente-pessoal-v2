import { Link } from "next-view-transitions";
import Image from "next/image";
import { headers } from "next/headers";
import { login } from "@/lib/actions/auth";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { GLASS_FIELD, HERO_GLASS, HERO_SOLID } from "@/components/immersive";
import { Reveal } from "@/components/effects/reveal";
import { GoogleButton } from "@/components/auth/google-button";
import { isWebViewUA } from "@/lib/auth/webview";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { error, message } = await searchParams;

  // O botão do Google só entra quando o provider está configurado (interruptor
  // de env) e fora do WebView do APK, onde o Google recusa o fluxo OAuth.
  const ua = (await headers()).get("user-agent");
  const mostrarGoogle =
    process.env.NEXT_PUBLIC_GOOGLE_LOGIN_ON === "1" && !isWebViewUA(ua);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Reveal className="w-full max-w-sm">
        <div className="imm-glass rounded-3xl p-8 text-white shadow-2xl">
          <div className="flex items-center gap-3">
            <Image src="/logo.png" alt="Zênite" width={48} height={48} className="h-12 w-12 shrink-0" />
            <h1
              className="text-gradient text-3xl font-extrabold tracking-tighter"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Zênite
            </h1>
          </div>
          <p className="mt-1 text-sm text-white/70">Assistente Pessoal. Entre para acessar seu painel.</p>

          {error && (
            <p className="mt-4 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}
          {message && (
            <p className="mt-4 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
              {message}
            </p>
          )}

          {mostrarGoogle && (
            <div className="mt-6 space-y-4">
              <GoogleButton />
              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-white/15" />
                <span className="text-xs text-white/70">ou</span>
                <span className="h-px flex-1 bg-white/15" />
              </div>
            </div>
          )}

          <form className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-sm font-medium text-white/85">
                E-mail
              </label>
              <Input id="email" name="email" type="email" autoComplete="email" placeholder="voce@exemplo.com" className={cn(GLASS_FIELD, "h-auto focus:ring-0")} required />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="text-sm font-medium text-white/85">
                Senha
              </label>
              <Input id="password" name="password" type="password" autoComplete="current-password" placeholder="••••••••" className={cn(GLASS_FIELD, "h-auto focus:ring-0")} required />
            </div>

            <div className="text-right">
              <Link href="/recuperar-senha" className="text-xs text-white/70 hover:text-white hover:underline">
                Esqueceu a senha?
              </Link>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                formAction={login}
                className={cn(HERO_SOLID, "flex-1 justify-center")}
              >
                Entrar
              </button>
              <Link
                href="/cadastro"
                className={cn(HERO_GLASS, "flex-1 justify-center")}
              >
                Criar conta
              </Link>
            </div>
          </form>
        </div>
      </Reveal>
    </div>
  );
}
