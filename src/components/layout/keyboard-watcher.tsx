"use client";

import { useEffect } from "react";
import { isEditableTarget, isKeyboardOpen, keyboardInset } from "@/lib/keyboard";

/**
 * Vigia único do teclado do celular (Onda 39). Lê a área visível e grava no <html>:
 * --kb (quanto o teclado cobre), --vvh (altura visível) e data-keyboard="open".
 * Sem visualViewport (navegador antigo) não faz nada.
 */
export function KeyboardWatcher() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let baseWidth = 0;
    let baseHeight = 0;
    let frame = 0;

    const apply = () => {
      frame = 0;
      const width = Math.round(vv.width);
      if (width !== baseWidth) {
        // girou o aparelho (ou primeira leitura): a referência recomeça
        baseWidth = width;
        baseHeight = vv.height;
      } else if (vv.height > baseHeight) {
        baseHeight = vv.height;
      }
      const editableFocused = isEditableTarget(document.activeElement as HTMLElement | null);
      const open = isKeyboardOpen({ baselineHeight: baseHeight, vvHeight: vv.height, editableFocused });
      const kb = open ? keyboardInset({ innerHeight: window.innerHeight, vvHeight: vv.height, vvOffsetTop: vv.offsetTop }) : 0;
      root.style.setProperty("--kb", `${kb}px`);
      root.style.setProperty("--vvh", `${Math.round(vv.height)}px`);
      if (open) root.dataset.keyboard = "open";
      else delete root.dataset.keyboard;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };

    apply();
    vv.addEventListener("resize", schedule);
    vv.addEventListener("scroll", schedule);
    document.addEventListener("focusin", schedule);
    document.addEventListener("focusout", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      vv.removeEventListener("resize", schedule);
      vv.removeEventListener("scroll", schedule);
      document.removeEventListener("focusin", schedule);
      document.removeEventListener("focusout", schedule);
      root.style.removeProperty("--kb");
      root.style.removeProperty("--vvh");
      delete root.dataset.keyboard;
    };
  }, []);
  return null;
}
