"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, Check, X } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, PillTabs, ListRow, GLASS_FIELD, GlassEmpty, useConfirm } from "@/components/immersive";
import { IconPicker } from "@/components/ui/icon-picker";
import { EntityIcon } from "@/components/ui/entity-icon";
import { createCategory, updateCategory, deleteCategory } from "@/lib/actions/finance";
import { deleteCategoryRule } from "@/lib/actions/review";
import type { Category, CategoryRule, TxType } from "@/types/finance";

type Tab = TxType | "rules";
type Editing = { id: number | null; name: string; icon: string } | null;

/** Categorias (despesa e receita) e regras de categoria, numa janela só. */
export function CategoriesRulesSheet({ categories, rules, onClose }: { categories: Category[]; rules: CategoryRule[]; onClose: () => void }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>("expense");
  const [editing, setEditing] = useState<Editing>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const catById = new Map(categories.map((c) => [c.id, c]));
  const list = tab === "rules" ? [] : categories.filter((c) => c.kind === tab).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

  async function save() {
    if (!editing || tab === "rules") return;
    if (!editing.name.trim()) return toast.error("Dê um nome à categoria.");
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const input = { name: editing.name.trim(), icon: editing.icon || "tag", kind: tab };
      if (editing.id) await updateCategory(editing.id, input);
      else await createCategory(input);
      setEditing(null);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  async function removeCategory(c: Category) {
    if (!(await confirm({ title: "Excluir categoria", message: `Excluir "${c.name}"? Os lançamentos dela ficam sem categoria e as regras dela somem.`, confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      await deleteCategory(c.id);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }

  async function removeRule(r: CategoryRule) {
    if (!(await confirm({ title: "Excluir regra", message: `Excluir a regra "${r.pattern}"? Os lançamentos já categorizados não mudam.`, confirmLabel: "Excluir", tone: "danger" }))) return;
    try {
      await deleteCategoryRule(r.id);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }

  const editor = editing && (
    <div className="space-y-3 rounded-2xl bg-white/8 p-3">
      <input className={GLASS_FIELD} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Nome da categoria" autoFocus />
      <IconPicker value={editing.icon} onChange={(icon) => setEditing({ ...editing, icon })} fallback="tag" />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setEditing(null)} className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-white/75 hover:bg-white/10"><X className="h-3.5 w-3.5" /> Cancelar</button>
        <button type="button" onClick={save} disabled={saving} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1220] disabled:opacity-50"><Check className="h-3.5 w-3.5" /> Salvar</button>
      </div>
    </div>
  );

  return (
    <GlassSheet title="Categorias e regras" size="lg" onClose={onClose}>
      <div className="space-y-4">
        <PillTabs<Tab>
          label="Seção"
          value={tab}
          onChange={(v) => { setTab(v); setEditing(null); }}
          items={[
            { value: "expense", label: "Despesas" },
            { value: "income", label: "Receitas" },
            { value: "rules", label: "Regras", count: rules.length },
          ]}
        />

        {tab === "rules" ? (
          rules.length === 0 ? (
            <GlassEmpty lottie="/lottie/empty-finance.lottie" text={'Nenhuma regra ainda. Ao revisar um lançamento, marque "Sempre usar esta categoria".'} />
          ) : (
            <div>
              {rules.map((r) => {
                const c = catById.get(r.category_id);
                return (
                  <ListRow
                    key={r.id}
                    leading={<span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white"><EntityIcon value={c?.icon ?? "tag"} size={16} /></span>}
                    title={`Descrição com "${r.pattern}"`}
                    meta={`vira ${c?.name ?? "categoria apagada"}`}
                    trailingInteractive
                    trailing={<button type="button" aria-label="Excluir regra" onClick={() => removeRule(r)} className="grid h-8 w-8 place-items-center rounded-full text-white/60 hover:bg-red-500/15 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>}
                  />
                );
              })}
            </div>
          )
        ) : (
          <>
            {editing?.id === null && editor}
            <div>
              {list.map((c) =>
                editing?.id === c.id ? (
                  <div key={c.id} className="py-1">{editor}</div>
                ) : (
                  <ListRow
                    key={c.id}
                    leading={<span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-white"><EntityIcon value={c.icon} size={16} /></span>}
                    title={c.name}
                    trailingInteractive
                    trailing={
                      <div className="flex gap-1">
                        <button type="button" aria-label="Editar" onClick={() => setEditing({ id: c.id, name: c.name, icon: c.icon })} className="grid h-8 w-8 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"><Pencil className="h-4 w-4" /></button>
                        <button type="button" aria-label="Excluir" onClick={() => removeCategory(c)} className="grid h-8 w-8 place-items-center rounded-full text-white/60 hover:bg-red-500/15 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    }
                  />
                )
              )}
            </div>
            {!editing && (
              <button type="button" onClick={() => setEditing({ id: null, name: "", icon: "" })} className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/20">
                <Plus className="h-4 w-4" /> Nova categoria
              </button>
            )}
          </>
        )}
      </div>
    </GlassSheet>
  );
}
