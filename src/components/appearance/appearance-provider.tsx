"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { toast } from "sonner";
import type { Appearance, AppearanceInput } from "@/lib/appearance/schema";
import { updateAppearance, uploadBackground } from "@/lib/actions/appearance";
import { resizeImage } from "@/lib/images";
import { AppearanceSheet } from "./appearance-sheet";

type Ctx = {
  appearance: Appearance;
  setAppearance: (patch: Partial<AppearanceInput>) => void;
  uploadPhoto: (file: File) => Promise<void>;
  uploading: boolean;
  openSheet: () => void;
};

const AppearanceContext = createContext<Ctx | null>(null);

export function useAppearance(): Ctx {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error("useAppearance fora do AppearanceProvider");
  return ctx;
}

function toInput(a: Appearance): AppearanceInput {
  const { mode, preset, color, auto, dim, blur } = a;
  return { mode, preset, color, auto, dim, blur };
}

export function AppearanceProvider({ initial, children }: { initial: Appearance; children: React.ReactNode }) {
  const [appearance, setPreview] = useState<Appearance>(initial);
  const [uploading, setUploading] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const saved = useRef<Appearance>(initial); // último valor confirmado pelo servidor
  const current = useRef<Appearance>(initial); // prévia mais recente (evita efeito dentro do setState)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((a: Appearance) => {
    current.current = a;
    setPreview(a);
  }, []);

  const setAppearance = useCallback(
    (patch: Partial<AppearanceInput>) => {
      const next = { ...current.current, ...patch };
      show(next);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        try {
          const r = await updateAppearance(toInput(next));
          if (r.ok) {
            saved.current = r.appearance;
            return;
          }
        } catch {
          // erro de rede ou exceção do servidor: tratado como falha abaixo
        }
        toast.error("Não foi possível salvar o fundo");
        show(saved.current);
      }, 500);
    },
    [show]
  );

  const uploadPhoto = useCallback(async (file: File) => {
    // cancela um salvamento pendente para ele não sobrescrever o preset do upload
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    setUploading(true);
    try {
      const small = await resizeImage(file, 1920, 0.85).catch(() => file);
      const fd = new FormData();
      fd.append("file", small);
      const r = await uploadBackground(fd);
      if (r.ok) {
        saved.current = r.appearance;
        show(r.appearance);
      } else {
        toast.error(r.error);
      }
    } catch {
      toast.error("Não foi possível enviar a foto");
    } finally {
      setUploading(false);
    }
  }, [show]);

  return (
    <AppearanceContext.Provider
      value={{ appearance, setAppearance, uploadPhoto, uploading, openSheet: () => setSheetOpen(true) }}
    >
      {children}
      {sheetOpen && <AppearanceSheet onClose={() => setSheetOpen(false)} />}
    </AppearanceContext.Provider>
  );
}
