import Image from "next/image";
import { headers } from "next/headers";
import { LoginForm } from "@/components/auth/login-form";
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
    <div className="flex min-h-dvh items-center justify-center px-4">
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

          <LoginForm />
        </div>
      </Reveal>
    </div>
  );
}
