import { Link } from "next-view-transitions";
import { HERO_SOLID } from "@/components/immersive";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#05070c] px-6 text-center text-white">
      <h1 className="font-display text-2xl font-bold">Página não encontrada</h1>
      <p className="text-sm text-white/70">O endereço mudou ou o item foi excluído.</p>
      <Link href="/" className={HERO_SOLID}>Ir para o Painel</Link>
    </main>
  );
}
