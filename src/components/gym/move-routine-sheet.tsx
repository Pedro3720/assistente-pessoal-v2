"use client";

import { Check, Folder, FolderMinus } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet } from "@/components/immersive";
import { moveRoutine } from "@/lib/actions/gym";
import { cn } from "@/lib/utils";
import type { GymFolder, GymRoutine } from "@/types/gym";
import { errorText } from "@/lib/errors";

export function MoveRoutineSheet({
  routine,
  folders,
  onClose,
}: {
  routine: GymRoutine;
  folders: GymFolder[];
  onClose: () => void;
}) {
  async function move(folderId: number | null) {
    onClose();
    if (folderId === routine.folder_id) return;
    try {
      await moveRoutine(routine.id, folderId);
    } catch (e) {
      toast.error(errorText(e, "Erro ao mover a ficha"));
    }
  }

  const options = [...folders.map((f) => ({ id: f.id as number | null, name: f.name })), { id: null, name: "Sem pasta" }];

  return (
    <GlassSheet title={`Mover "${routine.name}"`} onClose={onClose}>
      <div className="space-y-1">
        {options.map((o) => {
          const current = o.id === routine.folder_id;
          const Icon = o.id === null ? FolderMinus : Folder;
          return (
            <button
              key={o.id ?? "none"}
              type="button"
              onClick={() => move(o.id)}
              className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium hover:bg-white/10", current && "bg-white/10")}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/12">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 truncate">{o.name}</span>
              {current && <Check className="h-4 w-4 text-white/70" />}
            </button>
          );
        })}
      </div>
    </GlassSheet>
  );
}
