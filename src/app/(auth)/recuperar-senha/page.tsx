import { Link } from "next-view-transitions";
import Image from "next/image";
import { requestPasswordReset } from "@/lib/actions/auth";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { GLASS_FIELD, HERO_GLASS, HERO_SOLID } from "@/components/immersive";
import { Reveal } from "@/components/effects/reveal";

export default async function RecuperarSenhaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const { error, message } = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Reveal className="w-full max-w-sm">
        <div className="imm-glass rounded-3xl p-8 text-white shadow-2xl">
          <div className="flex items-center gap-3">
            <Image src="/logo.png" alt="Zênite" width={48} height={48} className="h-12 w-12 shrink-0" />
            <h1 className="text-gradient text-3xl font-extrabold tracking-tighter" style={{ fontFamily: "var(--font-display)" }}>
              Zênite
            </h1>
          </div>
          <p className="mt-1 text-sm text-white/70">Recuperar senha. Enviaremos um link para o seu e-mail.</p>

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

          <form className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-sm font-medium text-white/85">E-mail</label>
              <Input id="email" name="email" type="email" autoComplete="email" placeholder="voce@exemplo.com" className={cn(GLASS_FIELD, "h-auto focus:ring-0")} required />
            </div>
            <button
              formAction={requestPasswordReset}
              className={cn(HERO_SOLID, "w-full justify-center")}
            >
              Enviar link
            </button>
          </form>

          <p className="mt-3 text-center text-xs text-white/70">
            Abra o link no mesmo dispositivo e navegador em que fez este pedido.
          </p>

          <Link href="/login" className="mt-4 block text-center text-sm text-white/70 hover:text-white hover:underline">
            Voltar para o login
          </Link>
        </div>
      </Reveal>
    </div>
  );
}
