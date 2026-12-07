import { redirect } from "next/navigation";
import { CircleDot, CheckCheck, Lightbulb } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/auth/admin";
import { getAllSuggestions } from "@/lib/data/suggestion";
import { AdminSuggestionsView } from "@/components/suggestions/admin-suggestions-view";
import { Reveal } from "@/components/effects/reveal";
import { PageHero, StatStrip, StatCard } from "@/components/immersive";
import { BackgroundButton } from "@/components/appearance/background-button";

export default async function AdminSugestoesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!isAdminEmail(user?.email)) redirect("/");

  const suggestions = await getAllSuggestions();
  const open = suggestions.filter((s) => s.status === "aberto").length;
  const done = suggestions.length - open;

  return (
    <div className="mx-auto max-w-5xl space-y-5 text-white md:space-y-6">
      <Reveal>
        <PageHero
          eyebrow="Admin"
          title="Sugestões"
          status={open === 0 ? "Nenhuma em aberto" : open === 1 ? "1 em aberto" : `${open} em aberto`}
          actions={<BackgroundButton />}
        />
      </Reveal>
      <StatStrip cols={3}>
        <StatCard icon={CircleDot} label="Em aberto" value={open} />
        <StatCard icon={CheckCheck} label="Feitas" value={done} />
        <StatCard icon={Lightbulb} label="Total" value={suggestions.length} />
      </StatStrip>
      <AdminSuggestionsView suggestions={suggestions} />
    </div>
  );
}
