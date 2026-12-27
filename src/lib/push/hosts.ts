/** Serviços de push dos navegadores. O servidor manda pedidos para o endereço gravado: outro destino não entra. */
const HOSTS = ["googleapis.com", "google.com", "push.services.mozilla.com", "notify.windows.com", "push.apple.com"];

export function isPushEndpoint(value: string): boolean {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.port || u.username || u.password) return false;
    return HOSTS.some((h) => u.hostname === h || u.hostname.endsWith("." + h));
  } catch {
    return false;
  }
}
