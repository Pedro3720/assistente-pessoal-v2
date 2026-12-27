"use client";

import { Link } from "next-view-transitions";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { GLASS_FIELD, HERO_GLASS, HERO_SOLID } from "@/components/immersive";
import { AvatarPicker } from "@/components/profile/avatar-picker";
import { signupWithProfile } from "@/lib/actions/auth";
import { MIN_PASSWORD } from "@/lib/validation/auth";
import { useAuthForm } from "./use-auth-form";

export function CadastroForm() {
  const [state, action, pending] = useAuthForm(signupWithProfile, "Não foi possível criar a conta agora. Tente de novo.");
  const v = state?.values;
  return (
    <form action={action} className="mt-6 space-y-4" aria-busy={pending}>
      {state?.error && (
        <p role="alert" className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {state.error}
        </p>
      )}

      <div className="space-y-1.5">
        <label htmlFor="display_name" className="text-sm font-medium text-white/85">Como o assistente vai te chamar</label>
        <Input id="display_name" name="display_name" placeholder="Seu nome" defaultValue={v?.display_name} maxLength={80} className={GLASS_FIELD} required />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="email" className="text-sm font-medium text-white/85">E-mail</label>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="voce@exemplo.com" defaultValue={v?.email} className={GLASS_FIELD} required />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="text-sm font-medium text-white/85">Senha</label>
        <Input id="password" name="password" type="password" autoComplete="new-password" placeholder="••••••••" minLength={MIN_PASSWORD} className={GLASS_FIELD} required />
        <p className="text-xs text-white/60">Pelo menos {MIN_PASSWORD} caracteres.</p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="phone" className="text-sm font-medium text-white/85">Telefone (opcional)</label>
        <Input id="phone" name="phone" placeholder="(00) 00000-0000" defaultValue={v?.phone} maxLength={30} className={GLASS_FIELD} />
      </div>

      <div className="space-y-1.5">
        <span className="text-sm font-medium text-white/85">Foto / avatar</span>
        <AvatarPicker name="cadastro" initialUrl={null} />
      </div>

      <button
        type="submit"
        disabled={pending}
        className={cn(HERO_SOLID, "w-full justify-center")}
      >
        {pending ? "Criando..." : "Criar conta"}
      </button>

      <p className="text-center text-sm text-white/70">
        Já tem conta?{" "}
        <Link href="/login" className="font-medium text-white underline-offset-2 hover:underline">Entrar</Link>
      </p>
    </form>
  );
}
