/** Pluggy (Open Finance): o widget roda num iframe deles. Só frame e conexão; nenhum script de fora é liberado. */
const PLUGGY_FRAME = "https://connect.pluggy.ai";
const PLUGGY_API = "https://api.pluggy.ai";

/**
 * Política de segurança das páginas. Cada resposta leva um código novo (nonce) e só roda o script que o traz: se um texto
 * malicioso virasse HTML, o navegador não o executaria. O estilo inline fica liberado porque o React usa style="".
 */
export function buildCsp(nonce: string, supabaseUrl: string, isDev: boolean): string {
  const origin = new URL(supabaseUrl).origin;
  return [
    `default-src 'self'`,
    `base-uri 'self'`,
    `object-src 'none'`,
    `frame-ancestors 'none'`,
    `form-action 'self'`,
    // No desenvolvimento o Next usa eval e websocket para recarregar a tela.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: ${origin}`,
    `font-src 'self' data:`,
    `connect-src 'self' ${origin} ${origin.replace(/^http/, "ws")} ${PLUGGY_API}${isDev ? " ws: wss:" : ""}`,
    `frame-src 'self' ${PLUGGY_FRAME}`,
    `worker-src 'self' blob:`,
    `manifest-src 'self'`,
    `media-src 'self'`,
    ...(isDev ? [] : [`upgrade-insecure-requests`]),
  ].join("; ");
}
