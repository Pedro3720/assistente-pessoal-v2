"use client";

import { useState } from "react";
import { Eye, EyeOff, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, GLASS_FIELD, HERO_GLASS } from "@/components/immersive";
import { cn } from "@/lib/utils";
import { createPassword, updatePassword } from "@/lib/actions/password";
import type { PasswordItem } from "@/types/password";
import { useDesktopAutofocus } from "@/hooks/use-desktop-autofocus";
import { errorText } from "@/lib/errors";

function generatePassword(len = 16): string {
  const charset = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*?";
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  let out = "";
  for (let i = 0; i < len; i++) out += charset[arr[i] % charset.length];
  return out;
}

export function PasswordModal({ editing, onClose }: { editing: PasswordItem | null; onClose: () => void }) {
  const desktopFocus = useDesktopAutofocus();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [username, setUsername] = useState(editing?.username ?? "");
  const [password, setPassword] = useState("");
  const [url, setUrl] = useState(editing?.url ?? "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!title.trim()) {
      toast.error("O título é obrigatório.");
      return;
    }
    setSaving(true);
    const payload = {
      title: title.trim(),
      username: username.trim() || null,
      password, // em branco no modo edição = mantém a atual
      url: url.trim() || null,
      notes: notes.trim() || null,
    };
    try {
      if (editing) await updatePassword(editing.id, payload);
      else await createPassword(payload);
      onClose();
    } catch (e) {
      toast.error(errorText(e, "Erro ao salvar"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <GlassSheet
      title={editing ? "Editar senha" : "Nova senha"}
      onClose={onClose}
      footer={
        <SheetFooter
          secondary={{ label: "Cancelar" }}
          primary={{
            label: saving ? "Salvando..." : editing ? "Salvar alterações" : "Salvar senha",
            onClick: save,
            disabled: saving || !title.trim(),
          }}
        />
      }
    >
      <div className="space-y-4">
        <div className="space-y-1">
          <label className="text-sm font-medium text-white/85">Título</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus={desktopFocus}
            placeholder="Ex: Gmail, Nubank..."
            className={GLASS_FIELD}
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-white/85">Usuário / e-mail</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="voce@exemplo.com"
            className={GLASS_FIELD}
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-white/85">Senha</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={editing ? "•••••• (em branco = manter)" : "Digite ou gere"}
                className={cn(GLASS_FIELD, "pr-10 font-mono")}
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-white/60 hover:text-white"
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => { setPassword(generatePassword()); setShow(true); }}
              className={cn(HERO_GLASS, "h-auto px-3 text-xs")}
              title="Gerar senha forte"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Gerar
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-white/85">URL</label>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className={GLASS_FIELD}
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-white/85">Notas</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Observações (opcional)..."
            className={cn(GLASS_FIELD, "resize-none")}
          />
        </div>
      </div>
    </GlassSheet>
  );
}
