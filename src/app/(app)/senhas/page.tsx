import { getPasswords } from "@/lib/data/password";
import { PasswordsView } from "@/components/passwords/passwords-view";
import { GlassError } from "@/components/immersive";
import type { PasswordItem } from "@/types/password";
import { loadErrorText } from "@/lib/load-error";

export default async function SenhasPage() {
  let passwords: PasswordItem[];
  try {
    passwords = await getPasswords();
  } catch (e) {
    return <PasswordsLoadError message={loadErrorText(e)} />;
  }

  return <PasswordsView passwords={passwords} />;
}

function PasswordsLoadError({ message }: { message: string }) {
  return (
    <GlassError title="Senhas" heading="Não foi possível carregar o cofre." message={message}>
      Se a tabela ainda não existe, rode{" "}
      <code className="rounded bg-white/10 px-1">supabase/migrations/20260701000003_passwords.sql</code>{" "}
      no SQL Editor do Supabase e recarregue.
    </GlassError>
  );
}
