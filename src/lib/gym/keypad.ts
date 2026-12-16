export type PadKey = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "." | "back" | "+" | "-";

export interface PadOptions {
  /** carga aceita ponto e 2 casas; reps só inteiros */
  decimals: boolean;
  /** valor em cinza, usado pelo + e − quando o campo está vazio */
  fallback: number | null;
}

const MAX_KG = 999.99;
const MAX_REPS = 999;

function fmt(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** Aplica uma tecla do teclado próprio ao texto do campo. Tecla inválida devolve o texto como estava. */
export function applyKey(text: string, key: PadKey, opts: PadOptions): string {
  const max = opts.decimals ? MAX_KG : MAX_REPS;
  if (key === "back") return text.slice(0, -1);
  if (key === "+" || key === "-") {
    const cur = text === "" || text === "." ? (opts.fallback ?? 0) : Number(text);
    const next = Math.min(max, Math.max(0, cur + (key === "+" ? 1 : -1)));
    return fmt(next);
  }
  if (key === ".") {
    if (!opts.decimals || text.includes(".")) return text;
    return (text === "" ? "0" : text) + ".";
  }
  // dígito
  if (opts.decimals && text.includes(".") && text.split(".")[1]!.length >= 2) return text;
  const next = text === "0" ? key : text + key;
  return Number(next) > max ? text : next;
}
