"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { changedFields, draftKey, dropDraft, loadDraft, saveDraft, type Attempt } from "@/lib/drafts";
import { uuid } from "@/lib/uuid";

/**
 * Guarda no aparelho o que muda num formulário e devolve quando ele abre de novo.
 *
 * `name` null desliga. `base` é a versão do servidor que está sendo editada ("" para algo novo). `restore` recebe os
 * campos guardados e os põe nos estados da tela. Chame `done()` depois que o servidor confirmar.
 *
 * `retryKey()` dá a chave da tentativa de criar: a resposta pode se perder no caminho (sinal ruim) com o registro já
 * gravado, e tocar em Salvar de novo com o mesmo conteúdo, até no dia seguinte, não pode duplicar.
 */
export function useDraft<T extends object>(
  name: string | null,
  base: string,
  values: T,
  restore: (saved: Partial<T>) => void,
  cancelHint = true
): { done: () => void; retryKey: () => string } {
  const initial = useRef(values);
  const touched = useRef(false);
  const finished = useRef(false);
  const attempt = useRef<Attempt | null>(null);

  useEffect(() => {
    if (!name) return;
    const saved = loadDraft<T>(draftKey(name), base);
    if (!saved) return;
    attempt.current = saved.attempt;
    restore(saved.values);
    toast("Recuperamos o que você tinha começado.", {
      id: `rascunho:${name}`,
      description: cancelHint ? "Para começar do zero, toque em Cancelar." : undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir
  }, [name]);

  const now = JSON.stringify(values);

  function keep() {
    if (!name || finished.current) return;
    // Depois de uma tentativa de envio vai tudo, até o que a tela preencheu sozinha: a data de hoje não pode virar a de
    // amanhã, senão o conteúdo muda, a chave também, e o registro entra duas vezes.
    const changed = attempt.current ? values : changedFields(initial.current, values);
    if (Object.keys(changed).length > 0) {
      touched.current = true;
      saveDraft<T>(draftKey(name), base, changed, attempt.current);
    } else if (touched.current) dropDraft(draftKey(name));
  }

  useEffect(() => {
    // na abertura não há o que guardar, e o rascunho recém-lido ainda não chegou aos estados
    if (!touched.current && now === JSON.stringify(initial.current)) return;
    keep();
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
    retryKey() {
      if (attempt.current?.content !== now) attempt.current = { key: uuid(), content: now };
      keep(); // antes de enviar: o app pode fechar no meio
      return attempt.current!.key;
    },
  };
}
