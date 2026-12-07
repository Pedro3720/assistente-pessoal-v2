import { CircleDot, CheckCheck, Lightbulb, Plus } from "lucide-react";
import { getSuggestions } from "@/lib/data/suggestion";
import { SuggestionsView } from "@/components/suggestions/suggestions-view";
import { Reveal } from "@/components/effects/reveal";
import { PageHero, HeroAction, StatStrip, StatCard } from "@/components/immersive";
import { BackgroundButton } from "@/components/appearance/background-button";

export default async function SugestoesPage() {
  const suggestions = await getSuggestions();
  const open = suggestions.filter((s) => s.status === "aberto").length;
  const done = suggestions.length - open;
  return (
    <div className="mx-auto max-w-5xl space-y-5 text-white md:space-y-6">
      <Reveal>
        <PageHero
          title="Sugestões"
          status={open === 0 ? "Nenhuma em aberto" : open === 1 ? "1 em aberto" : `${open} em aberto`}
          actions={
            <>
              <BackgroundButton />
              <HeroAction icon={Plus} variant="solid" href="#sugg-form">Nova sugestão</HeroAction>
            </>
          }
        />
      </Reveal>
      <StatStrip cols={3}>
        <StatCard icon={CircleDot} label="Em aberto" value={open} />
        <StatCard icon={CheckCheck} label="Feitas" value={done} />
        <StatCard icon={Lightbulb} label="Total" value={suggestions.length} />
      </StatStrip>
      <SuggestionsView suggestions={suggestions} />
    </div>
  );
}
