import { uuidParam } from "@/lib/validation/common";
import { parseInput } from "@/lib/validation/parse";

/** Chave da tentativa vinda do formulário (`retryKey`, migração 33): reenviar o mesmo registro não grava duas vezes. */
export function parseClientKey(raw: string | undefined): string | null {
  return parseInput(uuidParam.optional(), raw) ?? null;
}

/** O banco recusou porque esta tentativa já tinha sido gravada: para a pessoa, está salvo. */
export function alreadySaved(error: { code?: string; message: string } | null): boolean {
  return error?.code === "23505" && error.message.includes("_client_key_uidx");
}
