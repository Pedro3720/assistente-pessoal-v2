"use client";

import type { ReactNode } from "react";
import { ChevronDown, GripVertical, MoreHorizontal } from "lucide-react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "@/lib/utils";

/** Pasta recolhível (vidro). `sortableId` null = "Sem pasta" (não arrasta e não tem menu). */
export function FolderSection({
  sortableId,
  title,
  count,
  collapsed,
  onToggle,
  onMenu,
  children,
}: {
  sortableId: string | null;
  title: string;
  count: number;
  collapsed: boolean;
  onToggle: () => void;
  onMenu?: () => void;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: sortableId ?? "folder-none",
    disabled: sortableId === null,
  });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 };

  return (
    <section ref={setNodeRef} style={style} className="imm-glass overflow-hidden rounded-3xl text-white">
      <div className="flex items-center gap-2 px-4 pb-2 pt-4 md:px-5">
        {sortableId !== null && (
          <button
            type="button"
            className="cursor-grab touch-none text-white/40 hover:text-white active:cursor-grabbing"
            title="Arrastar para reordenar"
            aria-label={`Arrastar pasta ${title}`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <ChevronDown className={cn("h-4 w-4 shrink-0 text-white/70 transition-transform", collapsed && "-rotate-90")} />
          <h2 className="truncate font-display text-base font-bold tracking-tight">{title}</h2>
          <span className="text-sm text-white/55">({count})</span>
        </button>
        {onMenu && (
          <button
            type="button"
            onClick={onMenu}
            aria-label={`Ações da pasta ${title}`}
            className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        )}
      </div>
      {!collapsed && <div className="space-y-2 px-3 pb-3 md:px-4 md:pb-4">{children}</div>}
    </section>
  );
}
