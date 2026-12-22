"use client";

import { useState, useTransition } from "react";
import { Copy, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { GLASS_FIELD, HERO_GLASS, HERO_SOLID, useConfirm } from "@/components/immersive";
import { createPanelKey, revokePanelKey } from "@/lib/actions/panel";
import type { PanelKeyInfo } from "@/lib/data/panel";
import { formatDateBR, spDateParts } from "@/lib/dates";

const when = (iso: string) => {
  const { date, time } = spDateParts(iso);
  return `${formatDateBR(date)} às ${time}`;
};

export function PanelKey({ info }: { info: PanelKeyInfo | null }) {
  const confirm = useConfirm();
  const [code, setCode] = useState<string | null>(null);
  const [busy, start] = useTransition();

  // A confirmação fica fora do start: dentro da transição, a janela só apareceria depois da resposta dela.
  const create = async () => {
    if ((info || code) && !(await confirm({ title: "Trocar o código?", message: "O código atual para de funcionar na hora.", confirmLabel: "Trocar" }))) return;
    start(async () => {
      try {
        setCode(`${window.location.origin}/api/painel#${await createPanelKey()}`);
      } catch {
        toast.error("Não deu para criar o código. Tente de novo.");
      }
    });
  };

  const revoke = async () => {
    if (!(await confirm({ title: "Cancelar o código?", message: "O celular deixa de mostrar seus compromissos e tarefas.", confirmLabel: "Cancelar código", tone: "danger" }))) return;
    start(async () => {
      try {
        await revokePanelKey();
        setCode(null);
        toast.success("Código cancelado.");
      } catch {
        toast.error("Não deu para cancelar. Tente de novo.");
      }
    });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code!);
      toast.success("Código copiado.");
    } catch {
      toast.error("Não deu para copiar. Selecione o código e copie.");
    }
  };

  return (
    <div className="space-y-4">
      {code ? (
        <div className="space-y-2">
          <label htmlFor="panel-code" className="text-sm font-medium">Seu código</label>
          <div className="flex gap-2">
            <input id="panel-code" readOnly value={code} onFocus={(e) => e.target.select()} className={GLASS_FIELD} />
            <button type="button" onClick={copy} className={HERO_SOLID}><Copy className="h-4 w-4" /> Copiar</button>
          </div>
          <p className="text-sm text-white/65">Cole no TelaDois, em Painel do celular. Por segurança, ele não aparece de novo.</p>
        </div>
      ) : (
        info && (
          <p className="text-sm text-white/65">
            Código criado em {when(info.created_at)}. {info.last_used_at ? `Último uso em ${when(info.last_used_at)}.` : "Ainda não foi usado."}
          </p>
        )
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={create} disabled={busy} className={info || code ? HERO_GLASS : HERO_SOLID}>
          <Smartphone className="h-4 w-4" /> {info || code ? "Trocar código" : "Gerar código"}
        </button>
        {(info || code) && (
          <button type="button" onClick={revoke} disabled={busy} className={HERO_GLASS}>Cancelar código</button>
        )}
      </div>
    </div>
  );
}
