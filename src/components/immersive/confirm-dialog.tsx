"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { HERO_GLASS, HERO_SOLID } from "./hero-action";

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  tone?: "danger" | "default";
};

type Request = ConfirmOptions & { resolve: (ok: boolean) => void };

// Sem provider (não deveria acontecer nas áreas), cai na caixa do navegador.
const Ctx = createContext<(o: ConfirmOptions) => Promise<boolean>>(async (o) => window.confirm(o.title));

/** Confirmação de vidro por Promise: `if (!(await confirm({ title: "Excluir esta tarefa?" }))) return;` */
export function useConfirm() {
  return useContext(Ctx);
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<Request | null>(null);
  const confirm = useCallback(
    (o: ConfirmOptions) => new Promise<boolean>((resolve) => setReq({ ...o, resolve })),
    []
  );
  const done = (ok: boolean) => {
    req?.resolve(ok);
    setReq(null);
  };
  return (
    <Ctx.Provider value={confirm}>
      {children}
      {req && <ConfirmDialog req={req} onDone={done} />}
    </Ctx.Provider>
  );
}

function ConfirmDialog({ req, onDone }: { req: Request; onDone: (ok: boolean) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onDone]);

  const danger = (req.tone ?? "danger") === "danger";
  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={() => onDone(false)}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="imm-glass-strong w-full max-w-sm rounded-3xl p-6 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-title" className="font-display text-lg font-bold tracking-tight">
          {req.title}
        </h2>
        {req.message && <p className="mt-2 text-sm text-white/70">{req.message}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" autoFocus onClick={() => onDone(false)} className={HERO_GLASS}>
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onDone(true)}
            className={
              danger
                ? "inline-flex h-10 items-center rounded-full bg-red-500/90 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-500"
                : cn(HERO_SOLID)
            }
          >
            {req.confirmLabel ?? "Excluir"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
