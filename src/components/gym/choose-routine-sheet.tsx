"use client";

import { useRouter } from "next/navigation";
import { ClipboardList, Play } from "lucide-react";
import { GlassSheet, useSheetClose } from "@/components/immersive";
import { groupRoutines } from "@/lib/gym/routine";
import type { GymFolder, GymRoutine } from "@/types/gym";
import { SectionTitle } from "./exercise-library";

/** "Escolher ficha" para começar um treino (ação rápida do celular). */
export function ChooseRoutineSheet({ routines, folders, onClose }: { routines: GymRoutine[]; folders: GymFolder[]; onClose: () => void }) {
  return (
    <GlassSheet title="Começar treino" onClose={onClose}>
      <ChooseList routines={routines} folders={folders} />
    </GlassSheet>
  );
}

function ChooseList({ routines, folders }: { routines: GymRoutine[]; folders: GymFolder[] }) {
  const router = useRouter();
  const close = useSheetClose();
  const go = (href: string) => {
    close();
    router.push(href);
  };
  const groups = groupRoutines(routines, folders).filter((g) => g.routines.length > 0);
  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => go("/academia/treino?livre=1")}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium hover:bg-white/10"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/12">
          <Play className="h-4 w-4" />
        </span>
        Treino livre
      </button>
      {groups.map((g) => (
        <div key={g.folder?.id ?? "none"}>
          <SectionTitle>{g.folder?.name ?? "Sem pasta"}</SectionTitle>
          {g.routines.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => go(`/academia/treino?ficha=${r.id}`)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium hover:bg-white/10"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/12">
                <ClipboardList className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 truncate">{r.name}</span>
              <span className="text-xs text-white/50">{r.exercises.length} ex.</span>
            </button>
          ))}
        </div>
      ))}
      {routines.length === 0 && <p className="px-3 py-2 text-sm text-white/60">Você ainda não tem fichas. Comece um treino livre ou crie uma ficha.</p>}
    </div>
  );
}
