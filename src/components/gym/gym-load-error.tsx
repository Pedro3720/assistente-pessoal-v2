import { GlassError } from "@/components/immersive";

export function GymLoadError({ title = "Academia", message }: { title?: string; message: string }) {
  return (
    <GlassError title={title} heading="Não foi possível carregar a Academia." message={message}>
      Se as tabelas ainda não existem, rode{" "}
      <code className="rounded bg-white/10 px-1">supabase/migrations/20260701000027_gym.sql</code> no SQL Editor do
      Supabase e recarregue.
    </GlassError>
  );
}
