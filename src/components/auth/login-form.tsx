"use client";

import { Link } from "next-view-transitions";
import { Input } from "@/components/ui/input";
import { GLASS_FIELD, HERO_GLASS, HERO_SOLID } from "@/components/immersive";
import { login } from "@/lib/actions/auth";
import { cn } from "@/lib/utils";
import { useAuthForm } from "./use-auth-form";

export function LoginForm() {
  const [state, action, pending] = useAuthForm(login, "Não foi possível entrar agora. Tente de novo.");
  return (
    <form action={action} className="mt-6 space-y-4" aria-busy={pending}>
      {state?.error && (
        <p role="alert" className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {state.error}
        </p>
      )}
      <div className="space-y-1.5">
        <label htmlFor="email" className="text-sm font-medium text-white/85">
          E-mail
        </label>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="voce@exemplo.com" defaultValue={state?.values?.email} className={GLASS_FIELD} required />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="text-sm font-medium text-white/85">
          Senha
        </label>
        <Input id="password" name="password" type="password" autoComplete="current-password" placeholder="••••••••" className={GLASS_FIELD} required />
      </div>

      <div className="text-right">
        <Link href="/recuperar-senha" className="text-xs text-white/70 hover:text-white hover:underline">
          Esqueceu a senha?
        </Link>
      </div>

      <div className="flex gap-2 pt-1">
        <button disabled={pending} className={cn(HERO_SOLID, "flex-1 justify-center")}>
          {pending ? "Entrando..." : "Entrar"}
        </button>
        <Link href="/cadastro" className={cn(HERO_GLASS, "flex-1 justify-center")}>
          Criar conta
        </Link>
      </div>
    </form>
  );
}
