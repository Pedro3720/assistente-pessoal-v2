"use client";

import type { LucideIcon } from "lucide-react";
import { GlassSheet } from "@/components/immersive";
import { cn } from "@/lib/utils";

export interface SheetAction {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  danger?: boolean;
}

/** Menu ⋯ no padrão do projeto: janela de vidro com a lista de ações (como "Mais ações" de Finanças). */
export function ActionSheet({ title, actions, onClose }: { title: string; actions: SheetAction[]; onClose: () => void }) {
  return (
    <GlassSheet title={title} onClose={onClose}>
      <div className="space-y-1">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={() => {
              onClose();
              a.onClick();
            }}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium",
              a.danger ? "text-red-300 hover:bg-red-500/10" : "text-white hover:bg-white/10"
            )}
          >
            <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full", a.danger ? "bg-red-500/15" : "bg-white/12")}>
              <a.icon className="h-4 w-4" />
            </span>
            {a.label}
          </button>
        ))}
      </div>
    </GlassSheet>
  );
}
