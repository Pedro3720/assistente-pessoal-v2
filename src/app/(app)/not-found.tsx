import { GlassCard, HeroAction } from "@/components/immersive";

export default function NotFound() {
  return (
    <GlassCard body="padded">
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <h1 className="font-display text-xl font-bold">Não encontramos este item</h1>
        <p className="text-sm text-white/70">Ele pode ter sido excluído, ou o endereço mudou.</p>
        <HeroAction variant="solid" keepLabel href="/">Ir para o Painel</HeroAction>
      </div>
    </GlassCard>
  );
}
