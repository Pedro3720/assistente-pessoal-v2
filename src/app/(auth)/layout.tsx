import { AppearanceProvider } from "@/components/appearance/appearance-provider";
import { BackgroundLayer } from "@/components/appearance/background-layer";
import { DEFAULT_APPEARANCE } from "@/lib/appearance/schema";

/** Telas de entrada: a mesma foto que um usuário novo vê no app (Lago, escurecer 60%, desfoque 3px). */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppearanceProvider initial={DEFAULT_APPEARANCE}>
      <BackgroundLayer />
      {children}
    </AppearanceProvider>
  );
}
