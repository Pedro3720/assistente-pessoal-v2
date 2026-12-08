"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Check, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, GLASS_FIELD, HERO_SOLID, useConfirm } from "@/components/immersive";
import { createTaskCategory, updateTaskCategory, deleteTaskCategory } from "@/lib/actions/task";
import { TASK_CATEGORY_COLORS } from "@/lib/tasks/constants";
import type { TaskCategory } from "@/types/task";

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {TASK_CATEGORY_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          className={`h-6 w-6 rounded-full border-2 transition-all ${
            value === c ? "scale-110 border-white" : "border-transparent"
          }`}
          style={{ backgroundColor: c }}
          aria-label={`Cor ${c}`}
        />
      ))}
    </div>
  );
}

export function TaskCategoryManager({
  categories,
  onClose,
}: {
  categories: TaskCategory[];
  onClose: () => void;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [name, setName] = useState("");
  const [color, setColor] = useState(TASK_CATEGORY_COLORS[0]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState(TASK_CATEGORY_COLORS[0]);

  async function add() {
    if (!name.trim()) return;
    try {
      await createTaskCategory({ name: name.trim(), color });
      setName("");
      setColor(TASK_CATEGORY_COLORS[0]);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar");
    }
  }

  async function saveEdit(id: number) {
    if (!editName.trim()) return;
    try {
      await updateTaskCategory(id, { name: editName.trim(), color: editColor });
      setEditingId(null);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    }
  }

  async function remove(id: number) {
    if (!(await confirm({ title: "Excluir esta categoria?", message: "As tarefas dela ficam sem categoria." }))) return;
    try {
      await deleteTaskCategory(id);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }

  return (
    <GlassSheet title="Categorias de tarefas" onClose={onClose}>
      <div className="space-y-5">
        {/* adicionar */}
        <div className="space-y-2 rounded-2xl border border-dashed border-white/20 p-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome da categoria (ex.: Trabalho)"
            className={GLASS_FIELD}
          />
          <ColorPicker value={color} onChange={setColor} />
          <button
            onClick={add}
            disabled={!name.trim()}
            className={`${HERO_SOLID} w-full justify-center disabled:opacity-50`}
          >
            <Plus className="h-4 w-4" /> Adicionar
          </button>
        </div>

        {/* lista */}
        <div className="space-y-1.5">
          {categories.length === 0 ? (
            <p className="text-sm text-white/60">Nenhuma categoria ainda.</p>
          ) : (
            categories.map((c) => (
              <div key={c.id} className="rounded-2xl px-2 py-2 hover:bg-white/10">
                {editingId === c.id ? (
                  <div className="space-y-2">
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className={GLASS_FIELD}
                    />
                    <ColorPicker value={editColor} onChange={setEditColor} />
                    <div className="flex gap-2">
                      <button
                        onClick={() => saveEdit(c.id)}
                        className="flex flex-1 items-center justify-center gap-1 rounded-full bg-white py-1.5 text-xs font-medium text-[#0B1220]"
                      >
                        <Check className="h-3.5 w-3.5" /> Salvar
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-white/80 hover:bg-white/20"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                    <span className="flex-1 truncate text-sm">{c.name}</span>
                    <button
                      onClick={() => {
                        setEditingId(c.id);
                        setEditName(c.name);
                        setEditColor(c.color);
                      }}
                      className="p-1 text-white/60 hover:text-white"
                      title="Editar"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => remove(c.id)}
                      className="p-1 text-white/60 hover:text-red-300"
                      title="Excluir"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </GlassSheet>
  );
}
