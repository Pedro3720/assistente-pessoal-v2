"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createCategory, updateCategory } from "@/lib/actions/finance";
import { SelectMenu, type SelectOption } from "@/components/ui/select-menu";
import { IconPicker } from "@/components/ui/icon-picker";
import type { Category, TxType } from "@/types/finance";

/**
 * Seletor de categoria da revisão do extrato: além de escolher, permite criar
 * uma categoria nova e renomear ou trocar o ícone das existentes sem sair da
 * tela.
 *
 * Categoria NÃO tem cor no banco: o schema é `categoryInput = { name, icon,
 * kind }` e o tipo `Category` não tem campo de cor. A identidade visual da
 * categoria é o emoji.
 */
export function CategorySelect({
  value,
  categories,
  kind,
  disabled = false,
  onChange,
}: {
  value: number | null;
  categories: Category[];
  kind: TxType;
  disabled?: boolean;
  onChange: (id: number | null) => void;
}) {
  const router = useRouter();
  const [form, setForm] = useState<{ id: number | null; name: string; icon: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const options: SelectOption[] = [
    { value: "", label: "Sem categoria" },
    ...categories.map((c) => ({ value: String(c.id), label: c.name, icon: c.icon })),
  ];

  async function salvar() {
    if (!form || !form.name.trim()) return;
    setSaving(true);
    try {
      if (form.id === null) {
        const nova = await createCategory({ name: form.name.trim(), icon: form.icon || "tag", kind });
        // já deixa a categoria nova aplicada na linha que a criou
        if (nova && typeof nova.id === "number") onChange(nova.id);
        toast.success("Categoria criada");
      } else {
        await updateCategory(form.id, { name: form.name.trim(), icon: form.icon || "tag" });
        toast.success("Categoria atualizada");
      }
      setForm(null);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar categoria");
    } finally {
      setSaving(false);
    }
  }

  const editor = form && (
    <div className="space-y-2 p-2">
      <div className="flex gap-1.5">
        <IconPicker value={form.icon} onChange={(v) => setForm({ ...form, icon: v })} />
        <input
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter") salvar();
          }}
          autoFocus
          placeholder="Nome da categoria"
          className="min-w-0 flex-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-xs text-white placeholder:text-white/50 outline-none focus:border-white/40"
        />
      </div>
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={salvar}
          disabled={saving || !form.name.trim()}
          className="flex-1 rounded-lg bg-white/20 py-1.5 text-xs font-semibold text-white hover:bg-white/30 disabled:opacity-50"
        >
          {saving ? "Salvando..." : "Salvar"}
        </button>
        <button
          type="button"
          onClick={() => setForm(null)}
          className="rounded-lg border border-white/15 px-2 py-1.5 text-xs text-white/70 hover:bg-white/10"
        >
          Cancelar
        </button>
      </div>
    </div>
  );

  return (
    <SelectMenu
      value={value === null ? "" : String(value)}
      options={options}
      disabled={disabled}
      placeholder="Sem categoria"
      className="w-full"
      onChange={(v) => onChange(v === "" ? null : Number(v))}
      onEditOption={(o) => {
        const c = categories.find((x) => String(x.id) === o.value);
        if (c) setForm({ id: c.id, name: c.name, icon: c.icon });
      }}
      footer={
        form ? (
          editor
        ) : (
          <button
            type="button"
            onClick={() => setForm({ id: null, name: "", icon: "tag" })}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-white/80 hover:bg-white/10"
          >
            <Plus className="h-3.5 w-3.5" /> Nova categoria
          </button>
        )
      }
    />
  );
}
