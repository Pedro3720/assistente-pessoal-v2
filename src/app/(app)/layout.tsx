import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth/user";
import { getProfile } from "@/lib/data/profile";
import { Sidebar } from "@/components/layout/sidebar";
import { NotificationBanner } from "@/components/notifications/notification-banner";
import { IosInstallHint } from "@/components/pwa/ios-install-hint";
import { BottomNav } from "@/components/layout/bottom-nav";
import { isAdminEmail } from "@/lib/auth/admin";
import { AppFrame } from "@/components/ui/app-frame";
import { AppearanceProvider } from "@/components/appearance/appearance-provider";
import { BackgroundLayer } from "@/components/appearance/background-layer";
import { ConfirmProvider } from "@/components/immersive";
import { DEFAULT_APPEARANCE } from "@/lib/appearance/schema";
import { SessionCare } from "@/components/session-care";
import { WorkoutBanner } from "@/components/gym/workout/workout-banner";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Os dois em paralelo; getProfile reaproveita a mesma conferência de sessão.
  const [user, profile] = await Promise.all([getAuthUser(), getProfile()]);

  // Defesa em profundidade: o middleware já bloqueia, mas conferimos aqui também.
  if (!user) redirect("/login");

  const isAdmin = isAdminEmail(user.email);

  return (
    <ConfirmProvider>
      <AppearanceProvider initial={profile?.appearance ?? DEFAULT_APPEARANCE}>
        <BackgroundLayer />
        <SessionCare userId={user.id} />
        <div data-conta={user.id} className="flex min-h-dvh md:h-screen md:overflow-hidden">
          <Sidebar
            userEmail={user.email ?? ""}
            displayName={profile?.display_name ?? ""}
            avatarUrl={profile?.avatar_url ?? null}
            isAdmin={isAdmin}
            userId={user.id}
          />
          {/* min-w-0: item flex nasce com min-width:auto e NAO encolhe abaixo do
              conteudo. Sem isso, um texto longo (titulo de tarefa, descricao de
              sugestao) estica o main inteiro e a pagina fica mais larga que a tela
              no celular, obrigando a arrastar para o lado (sugestao #32). */}
          <main className="min-w-0 flex-1 md:h-screen">
            <AppFrame>
              {/* Coluna do app: uma largura maxima só, centralizada. Cada pagina
                  centraliza a propria largura de leitura dentro dela (mx-auto no
                  wrapper externo da rota). Tambem é o que limita o calendario, que
                  nao tem largura propria. */}
              <div className="mx-auto w-full max-w-7xl px-4 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+6rem)] md:px-6 md:py-6">
                <IosInstallHint />
                <NotificationBanner />
                {children}
              </div>
            </AppFrame>
          </main>
          <WorkoutBanner userId={user.id} variant="mobile" />
          <BottomNav isAdmin={isAdmin} />
        </div>
      </AppearanceProvider>
    </ConfirmProvider>
  );
}
