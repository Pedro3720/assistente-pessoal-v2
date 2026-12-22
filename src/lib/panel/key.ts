import { createHash, randomBytes } from "node:crypto";

/** Chave do painel do celular: 256 bits, 43 caracteres. O banco guarda só o hash. */
export function newPanelKey(): string {
  return randomBytes(32).toString("base64url");
}

export function hashPanelKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** A chave de "Authorization: Bearer <chave>", ou null fora do formato. */
export function bearerKey(header: string | null): string | null {
  return header?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1] ?? null;
}
