"use client";

import { useIsMobile } from "./use-is-mobile";

/**
 * Onda 39: foco automático só no computador. No celular o teclado abria junto com a gaveta e ela
 * fugia da tela; lá o teclado só abre quando o usuário toca no campo.
 */
export function useDesktopAutofocus(): boolean {
  return useIsMobile() === false;
}
