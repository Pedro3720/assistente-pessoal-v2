import "server-only";
import { unstable_rethrow } from "next/navigation";
import { UserError } from "@/lib/errors";

/** Falha ao carregar uma página, no servidor: o detalhe técnico vai para o log, não para a tela. */
export function loadErrorText(e: unknown): string {
  unstable_rethrow(e);
  if (e instanceof UserError) return e.message;
  console.error("[carregar]", e);
  return e instanceof Error && /TimeoutError|timeout/i.test(`${e.name} ${e.message}`)
    ? "O servidor demorou demais para responder. Tente de novo em instantes."
    : "Não foi possível buscar seus dados agora. Tente de novo em instantes.";
}
