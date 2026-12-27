"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { changedFields, draftKey, dropDraft, loadDraft, saveDraft } from "@/lib/drafts";

/**
 * Guarda no aparelho o que muda num formulário e devolve quando ele abre de novo.
 *
 * `name` null desliga. `base` é a versão do servidor que está sendo editada ("" para algo novo). `restore` recebe os
 * campos guardados e os põe nos estados da tela. Chame `done()` depois que o servidor confirmar.
 */
export function useDraft<T extends object>(name: string | null, base: string, values: T, restore: (saved: Partial<T>) => void, cancelHint = true): { done: () => void } {
  const initial = useRef(values);
  const touched = useRef(false);
  const finished = useRef(false);
  const put = useRef(restore);
  put.current = restore;

  useEffect(() => {
    if (!name) return;
    const saved = loadDraft<T>(draftKey(name), base);
    if (!saved) return;
    put.current(saved);
    toast("Recuperamos o que você tinha começado.", {
      id: `rascunho:${name}`,
      description: cancelHint ? "Para começar do zero, toque em Cancelar." : undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir
  }, [name]);

  const now = JSON.stringify(values);
  useEffect(() => {
    if (!name || finished.current) return;
    const changed = changedFields(initial.current, values);
    if (Object.keys(changed).length > 0) {
      touched.current = true;
      saveDraft<T>(draftKey(name), base, changed);
    } else if (touched.current) dropDraft(draftKey(name));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `now` é o conteúdo de `values`
  }, [name, base, now]);

  return {
    done() {
      finished.current = true;
      if (name) {
        dropDraft(draftKey(name));
        toast.dismiss(`rascunho:${name}`);
      }
    },
  };
}
