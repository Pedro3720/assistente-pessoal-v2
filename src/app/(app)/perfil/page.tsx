import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/data/profile";
import { ProfileForm } from "@/components/profile/profile-form";
import { AppearancePicker } from "@/components/appearance/appearance-picker";
import { Reveal } from "@/components/effects/reveal";
import { NewPasswordForm } from "@/components/auth/new-password-form";
import { NotificationsSetup } from "@/components/notifications/notifications-setup";
import { GoogleIdentity } from "@/components/profile/google-identity";
import { PageHero, GlassCard } from "@/components/immersive";

export default async function PerfilPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const profile = await getProfile();
  const name = profile?.display_name || user?.email?.split("@")[0] || "";

  return (
    <div className="mx-auto max-w-3xl space-y-5 text-white md:space-y-6">
      <Reveal>
        <PageHero title="Perfil" status={user?.email ? `${name} · ${user.email}` : name} />
      </Reveal>
      <Reveal>
        <GlassCard title="Dados">
          <ProfileForm profile={profile} />
        </GlassCard>
      </Reveal>
      <Reveal>
        <GlassCard title="Aparência">
          <p className="mb-4 text-sm text-white/65">
            Escolha a foto ou a cor de fundo do app. Vale para todos os seus aparelhos.
          </p>
          <AppearancePicker />
        </GlassCard>
      </Reveal>
      <Reveal>
        <GlassCard title="Trocar senha">
          <p className="mb-4 text-sm text-white/65">Defina uma nova senha de acesso.</p>
          <NewPasswordForm mode="change" />
        </GlassCard>
      </Reveal>
      {process.env.NEXT_PUBLIC_GOOGLE_LOGIN_ON === "1" && (
        <Reveal>
          <GlassCard title="Conta Google">
            <p className="mb-4 text-sm text-white/65">
              Vincule para entrar com o Google nesta mesma conta, com os seus dados.
            </p>
            <GoogleIdentity />
          </GlassCard>
        </Reveal>
      )}
      <Reveal>
        <GlassCard title="Notificações">
          <p className="mb-4 text-sm text-white/65">
            Receba lembretes de eventos e tarefas neste dispositivo, mesmo com o app fechado.
          </p>
          <NotificationsSetup />
        </GlassCard>
      </Reveal>
    </div>
  );
}
