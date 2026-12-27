import { createHash, timingSafeEqual } from "node:crypto";

/** Compara segredos em tempo constante. Sem segredo configurado, nunca confere. */
export function sameSecret(sent: string | null | undefined, expected: string | undefined): boolean {
  if (!sent || !expected) return false;
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(sent), h(expected));
}

/** Confere o cabeçalho "Authorization: Bearer <segredo>". */
export function sameBearer(header: string | null, expected: string | undefined): boolean {
  return sameSecret(header?.replace(/^Bearer\s+/i, ""), expected);
}
