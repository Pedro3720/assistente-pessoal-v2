/**
 * Conta do teclado do celular (Onda 39). Puro: sem React e sem DOM, para testar com node --test.
 * Quem aplica o resultado na tela é o KeyboardWatcher.
 */

/** Queda mínima da área visível para contar como teclado (a barra do navegador varia até ~100 px). */
export const KEYBOARD_MIN_DROP = 150;

/**
 * Quantos px da parte de baixo da janela de layout o teclado cobre. No iPhone a janela não encolhe,
 * então é a altura do teclado menos o deslocamento que o Safari faz. No Android com resizes-content
 * a janela encolhe junto e o resultado fica perto de 0.
 */
export function keyboardInset(v: { innerHeight: number; vvHeight: number; vvOffsetTop: number }): number {
  return Math.max(0, Math.round(v.innerHeight - v.vvHeight - v.vvOffsetTop));
}

/** Teclado aberto: um campo editável focado e a área visível bem abaixo da maior altura já vista. */
export function isKeyboardOpen(v: { baselineHeight: number; vvHeight: number; editableFocused: boolean }): boolean {
  return v.editableFocused && v.baselineHeight - v.vvHeight > KEYBOARD_MIN_DROP;
}

const NOT_TEXT = new Set(["checkbox", "radio", "range", "button", "submit", "reset", "color", "file", "image", "hidden"]);

/** O elemento abre o teclado do sistema ao receber foco? */
export function isEditableTarget(el: { tagName: string; type?: string; isContentEditable?: boolean } | null): boolean {
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName.toUpperCase();
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") return !NOT_TEXT.has((el.type ?? "").toLowerCase());
  return false;
}

/**
 * Quanto as barras fixas de baixo precisam descer (positivo) ou subir (negativo) para encostar no fim
 * da área visível. No iOS a janela de layout às vezes sai de sincronia com a área visível (depois do
 * teclado do sistema ou de a página encolher de repente) e as barras ficam no meio da tela. Com o
 * teclado do sistema aberto não compensa: as barras somem e as janelas usam --kb.
 */
export function fixedShift(v: { innerHeight: number; vvHeight: number; vvOffsetTop: number; keyboardOpen: boolean }): number {
  if (v.keyboardOpen) return 0;
  const gap = Math.round(v.innerHeight - v.vvHeight - v.vvOffsetTop);
  return Math.abs(gap) <= 1 ? 0 : -gap;
}
