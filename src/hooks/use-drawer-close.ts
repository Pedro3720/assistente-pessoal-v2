"use client";

import { useCallback, useEffect, useRef } from "react";

/** Duração da saída do vaul (TRANSITIONS.DURATION = 0.5s). */
const VAUL_EXIT_MS = 500;

/**
 * O `onAnimationEnd` do vaul só dispara quando o próprio vaul fecha a gaveta
 * (arrastar, Esc, toque fora). Quando nós fechamos pelo estado (`setOpen(false)`
 * no X, no Cancelar ou num item que abre outra janela), ele não dispara, e o
 * pai nunca fica sabendo que a gaveta fechou. Este fechamento avisa o pai ao
 * fim da animação de saída.
 */
export function useDrawerClose(setOpen: (open: boolean) => void, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return useCallback(() => {
    setOpen(false);
    if (timer.current) return;
    timer.current = setTimeout(() => onCloseRef.current(), VAUL_EXIT_MS);
  }, [setOpen]);
}
