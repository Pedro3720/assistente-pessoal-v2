/** Academia sem internet: conversa com o service worker (public/sw.js). */

const WARM_KEY = "zenite:gym-warm-at";
const WARM_EVERY_MS = 30 * 60 * 1000;
const PAGES = "zenite-pages";

/** Pede ao service worker para guardar as páginas da Academia (no máximo a cada 30 min). */
export function warmGymCache(): void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || !navigator.onLine) return;
  try {
    const last = Number(localStorage.getItem(WARM_KEY) ?? 0);
    if (Date.now() - last < WARM_EVERY_MS) return;
    navigator.serviceWorker.ready
      .then((reg) => {
        reg.active?.postMessage({ type: "gym-warm" });
        localStorage.setItem(WARM_KEY, String(Date.now()));
      })
      .catch(() => {});
  } catch {
    /* sem localStorage: não guarda */
  }
}

/** Apaga as páginas guardadas (têm dados do usuário). Usado ao sair da conta. */
export function clearPageCache(): void {
  try {
    localStorage.removeItem(WARM_KEY);
    navigator.serviceWorker?.controller?.postMessage({ type: "clear-pages" });
    void caches?.delete(PAGES);
  } catch {
    /* nada guardado */
  }
}
