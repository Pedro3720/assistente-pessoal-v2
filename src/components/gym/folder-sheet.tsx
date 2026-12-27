"use client";

import { useState } from "react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, GLASS_FIELD } from "@/components/immersive";
import { createFolder, renameFolder } from "@/lib/actions/gym";
import type { GymFolder } from "@/types/gym";
import { useDesktopAutofocus } from "@/hooks/use-desktop-autofocus";
import { errorText } from "@/lib/errors";

/** Criar pasta (editing null) ou renomear. */
export function FolderSheet({ editing, onClose }: { editing: GymFolder | null; onClose: () => void }) {
  const desktopFocus = useDesktopAutofocus();
  const [name, setName] = useState(editing?.name ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editing) await renameFolder(editing.id, { name });
      else await createFolder({ name });
      onClose();
    } catch (e) {
      toast.error(errorText(e, "Erro ao salvar a pasta"));
      setSaving(false);
    }
  }

  return (
    <GlassSheet
      title={editing ? "Renomear pasta" : "Nova pasta"}
      onClose={onClose}
      footer={
        <SheetFooter
          secondary={{ label: "Cancelar" }}
          primary={{ label: saving ? "Salvando..." : editing ? "Salvar" : "Criar pasta", onClick: save, disabled: saving || !name.trim() }}
        />
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="space-y-1"
      >
        <label htmlFor="gym-folder-name" className="text-sm font-medium text-white/85">Nome</label>
        <input
          id="gym-folder-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus={desktopFocus}
          maxLength={60}
          placeholder="Ex.: Treino ABC"
          className={GLASS_FIELD}
        />
      </form>
    </GlassSheet>
  );
}
