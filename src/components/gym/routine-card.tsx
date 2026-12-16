"use client";

import type { ReactNode } from "react";
import { GripVertical, MoreHorizontal } from "lucide-react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

/**
 * Card de ficha arrastável: nome, exercícios numa linha, contagem e menu ⋯.
 * `footer` recebe o botão "Começar" (Etapa 2).
 */
export function RoutineCard({
  id,
  name,
  summary,
  count,
  onOpen,
  onMenu,
  footer,
}: {
  id: number;
  name: string;
  summary: string;
  count: number;
  onOpen: () => void;
  onMenu: () => void;
  footer?: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 };

  return (
    <div ref={setNodeRef} style={style} className="rounded-2xl bg-white/[0.06] p-3 transition-colors hover:bg-white/10">
      <div className="flex items-start gap-2">
        <button
          type="button"
          className="mt-0.5 cursor-grab touch-none text-white/40 hover:text-white active:cursor-grabbing"
          title="Arrastar para reordenar"
          aria-label={`Arrastar ${name}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <div
          role="button"
          tabIndex={0}
          onClick={onOpen}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpen();
            }
          }}
          className="min-w-0 flex-1 cursor-pointer"
        >
          <h3 className="truncate text-[15px] font-semibold text-white">{name}</h3>
          <p className="mt-0.5 truncate text-xs text-white/60">{summary}</p>
          <p className="mt-1 text-[11px] text-white/45">
            {count === 1 ? "1 exercício" : `${count} exercícios`}
          </p>
        </div>
        <button
          type="button"
          onClick={onMenu}
          aria-label={`Ações da ficha ${name}`}
          className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </div>
      {footer && <div className="mt-3">{footer}</div>}
    </div>
  );
}
