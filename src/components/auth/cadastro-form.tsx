"use client";

import { Link } from "next-view-transitions";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { GLASS_FIELD, HERO_GLASS, HERO_SOLID } from "@/components/immersive";
import { AvatarPicker } from "@/components/profile/avatar-picker";
import { signupWithProfile } from "@/lib/actions/auth";

export function CadastroForm({ error }: { error?: string }) {
  return (
    <form action={signupWithProfile} className="mt-6 space-y-4">
      {error && (
        <p className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="space-y-1.5">
        <label htmlFor="display_name" className="text-sm font-medium text-white/85">Como o assistente vai te chamar</label>
        <Input id="display_name" name="display_name" placeholder="Seu nome" className={cn(GLASS_FIELD, "h-auto focus:ring-0")} required />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="email" className="text-sm font-medium text-white/85">E-mail</label>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="voce@exemplo.com" className={cn(GLASS_FIELD, "h-auto focus:ring-0")} required />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="text-sm font-medium text-white/85">Senha</label>
        <Input id="password" name="password" type="password" autoComplete="new-password" placeholder="••••••••" className={cn(GLASS_FIELD, "h-auto focus:ring-0")} required />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="phone" className="text-sm font-medium text-white/85">Telefone (opcional)</label>
        <Input id="phone" name="phone" placeholder="(00) 00000-0000" className={cn(GLASS_FIELD, "h-auto focus:ring-0")} />
      </div>

      <div className="space-y-1.5">
        <span className="text-sm font-medium text-white/85">Foto / avatar</span>
        <AvatarPicker name="cadastro" initialUrl={null} />
      </div>

      <button
        type="submit"
        className={cn(HERO_SOLID, "w-full justify-center")}
      >
        Criar conta
      </button>

      <p className="text-center text-sm text-white/70">
        Já tem conta?{" "}
        <Link href="/login" className="font-medium text-white underline-offset-2 hover:underline">Entrar</Link>
      </p>
    </form>
  );
}
