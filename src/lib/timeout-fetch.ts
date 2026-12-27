/** Teto de espera nas chamadas externas: melhor uma mensagem de erro do que uma tela girando para sempre. */
export const DB_TIMEOUT_MS = 15_000;
export const EXTERNAL_TIMEOUT_MS = 8_000;

export function timeoutFetch(ms: number, base: typeof fetch = fetch): typeof fetch {
  return (input, init) => {
    const limit = AbortSignal.timeout(ms);
    return base(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit });
  };
}
