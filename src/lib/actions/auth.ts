"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAuthRetryableFetchError, type AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { signupInput } from "@/lib/validation/profile";
import { uploadAvatarFile } from "@/lib/storage/avatar";
import { headers } from "next/headers";
import { resetRequestInput, passwordInput } from "@/lib/validation/auth";
import { UserError } from "@/lib/errors";
import { clearRate, clientNetwork, rateLimitOk } from "@/lib/ratelimit";

const TOO_MANY = "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
const DOWN = "O servidor de login não respondeu agora. Tente de novo em instantes.";

/** O que as telas de entrada recebem de volta. `values` devolve o que foi digitado (nunca a senha). */
export type AuthState = { error?: string; values?: Record<string, string> } | null;

function authMessage(error: AuthError, otherwise: string): string {
  if (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500) return DOWN;
  switch (error.code) {
    case "invalid_credentials":
      return "E-mail ou senha incorretos.";
    case "email_not_confirmed":
      return "Confirme o e-mail pelo link que enviamos antes de entrar.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return TOO_MANY;
    case "weak_password":
      return "Escolha uma senha mais forte.";
    case "same_password":
      return "A nova senha precisa ser diferente da atual.";
    default:
      return otherwise;
  }
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 320);
  const password = String(formData.get("password") ?? "");
  const values = { email };
  if (!email || !password) return { error: "Preencha o e-mail e a senha.", values };

  // Conta a tentativa ANTES de conferir a senha: pedidos ao mesmo tempo não passam do limite.
  const network = await clientNetwork();
  const account = `${email}|${network}`;
  const allowed = await Promise.all([rateLimitOk("loginNetwork", network), rateLimitOk("login", account)]);
  if (allowed.includes(false)) return { error: TOO_MANY, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: authMessage(error, "Não foi possível entrar agora. Tente de novo."), values };

  await clearRate("login", account);
  revalidatePath("/", "layout");
  redirect("/");
}

export async function signupWithProfile(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const text = (name: string) => String(formData.get(name) ?? "").slice(0, 500);
  const values = { display_name: text("display_name"), email: text("email"), phone: text("phone"), avatar_url: text("avatar_url") };

  const parsed = signupInput.safeParse({
    display_name: formData.get("display_name"),
    email: formData.get("email"),
    password: formData.get("password"),
    phone: values.phone || null,
    avatar_url: values.avatar_url || null,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  if (!(await rateLimitOk("signup", await clientNetwork()))) return { error: TOO_MANY, values };
  const { display_name, email, password, phone } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name, phone } },
  });
  if (error) {
    return { error: authMessage(error, "Não foi possível criar a conta com esses dados. Se você já tem conta, entre ou recupere a senha."), values };
  }

  // Confirmação de e-mail DESLIGADA → há sessão: sobe foto e completa o perfil.
  if (data.session && data.user) {
    let avatar_url = parsed.data.avatar_url;
    const file = formData.get("avatar_file");
    if (file instanceof File && file.size > 0) {
      try {
        avatar_url = await uploadAvatarFile(supabase, data.user.id, file);
      } catch {
        // Conta já foi criada; falha no upload da foto não deve interromper o cadastro.
        avatar_url = parsed.data.avatar_url;
      }
    }
    const { error: profileError } = await supabase
      .from("profiles")
      .upsert({ id: data.user.id, display_name, phone, avatar_url });
    if (profileError) {
      redirect(
        `/login?message=${encodeURIComponent(
          "Conta criada, mas houve um erro ao salvar o perfil. Tente entrar e completar o perfil."
        )}`
      );
    }
    revalidatePath("/", "layout");
    redirect("/");
  }

  // Confirmação de e-mail LIGADA → sem sessão: perfil básico já veio do gatilho.
  redirect(
    `/login?message=${encodeURIComponent(
      "Conta criada. Confirme o e-mail e depois envie sua foto em Perfil."
    )}`
  );
}

/** Encerra a sessão. A tela limpa o aparelho e vai para o login só depois que isto confirmar. */
export async function logout(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw new UserError("Não foi possível sair agora. Tente de novo em instantes.");
}

export async function requestPasswordReset(formData: FormData): Promise<void> {
  const network = await clientNetwork();
  if (!(await rateLimitOk("passwordReset", network))) {
    redirect(
      `/recuperar-senha?message=${encodeURIComponent(
        "Muitas solicitações. Aguarde um pouco antes de tentar de novo."
      )}`
    );
  }

  const parsed = resetRequestInput.safeParse({ email: String(formData.get("email") ?? "") });
  if (!parsed.success) {
    redirect(`/recuperar-senha?error=${encodeURIComponent(parsed.error.issues[0].message)}`);
  }
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? "https";
  const origin = `${proto}://${host}`;

  const supabase = await createClient();
  // A mensagem é sempre a mesma, exista ou não a conta (anti-enumeração). Só o servidor fora do ar é avisado.
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/api/auth/callback`,
  });
  if (error && (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500)) {
    redirect(`/recuperar-senha?error=${encodeURIComponent(DOWN)}`);
  }
  redirect(
    `/recuperar-senha?message=${encodeURIComponent(
      "Se existir uma conta com esse e-mail, enviamos um link para redefinir a senha."
    )}`
  );
}

export async function updatePassword(newPassword: string): Promise<{ error?: string }> {
  const network = await clientNetwork();
  if (!(await rateLimitOk("passwordChange", network))) {
    return { error: TOO_MANY };
  }

  const parsed = passwordInput.safeParse({ password: newPassword });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: authMessage(error, "Não foi possível trocar a senha agora. Tente de novo.") };
  revalidatePath("/", "layout");
  return {};
}
