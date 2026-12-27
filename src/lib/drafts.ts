/**
 * Rascunhos guardados no aparelho: o que a pessoa começou a escrever volta depois de uma ligação, da bateria acabar ou de
 * o celular fechar o app. Separados por conta, vencem em 7 dias e somem ao salvar, ao cancelar ou ao sair da conta.
 * O Cofre de senhas fica de fora de propósito.
 */
const PREFIX = "zenite:rascunho:";
const DAY_MS = 86_400_000;
export const DRAFT_DAYS = 7;

/** `base`: como estava o que veio do servidor. Se mudou de lá para cá, o rascunho é velho e não volta por cima. */
type Draft<T> = { at: number; base: string; values: Partial<T> };

const expired = (at: number, now: number) => now - at > DRAFT_DAYS * DAY_MS;

/** Só o que a pessoa mudou. O que a tela preenche sozinha (como a data de hoje) não entra e volta sempre atual. */
export function changedFields<T extends object>(initial: T, values: T): Partial<T> {
  const out: Partial<T> = {};
  for (const k of Object.keys(values) as (keyof T)[]) if (JSON.stringify(values[k]) !== JSON.stringify(initial[k])) out[k] = values[k];
  return out;
}

export function parseDraft<T>(raw: string | null, base: string, now: number): Partial<T> | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<Draft<T>>;
    if (typeof d.at !== "number" || typeof d.values !== "object" || d.values === null || expired(d.at, now) || d.base !== base) return null;
    return Object.keys(d.values).length > 0 ? d.values : null;
  } catch {
    return null;
  }
}

/** A conta aberta: o layout das áreas logadas a deixa no HTML. */
export function draftKey(name: string): string {
  return `${PREFIX}${document.querySelector("[data-conta]")?.getAttribute("data-conta") ?? ""}:${name}`;
}

export function loadDraft<T>(key: string, base: string): Partial<T> | null {
  try {
    const values = parseDraft<T>(localStorage.getItem(key), base, Date.now());
    if (values === null) localStorage.removeItem(key);
    return values;
  } catch {
    return null; // navegação privada ou armazenamento bloqueado: segue sem rascunho
  }
}

export function saveDraft<T>(key: string, base: string, values: Partial<T>): void {
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), base, values } satisfies Draft<T>));
  } catch {
    /* sem espaço ou bloqueado */
  }
}

export function dropDraft(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* bloqueado */
  }
}

/** `all`: a pessoa saiu da conta. Sem ele, só os vencidos. */
export function clearDrafts(all: boolean): void {
  try {
    for (const key of Object.keys(localStorage).filter((k) => k.startsWith(PREFIX))) {
      let at = 0;
      try {
        at = Number((JSON.parse(localStorage.getItem(key) ?? "{}") as Draft<unknown>).at) || 0;
      } catch {
        /* ilegível: vai embora */
      }
      if (all || expired(at, Date.now())) localStorage.removeItem(key);
    }
  } catch {
    /* bloqueado */
  }
}
