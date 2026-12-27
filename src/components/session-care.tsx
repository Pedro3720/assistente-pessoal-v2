"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { clearDrafts } from "@/lib/drafts";
import { keepPush } from "@/lib/push/client";

const STALE_MS = 10 * 60_000;
/** Só as telas de leitura: nas de preencher, buscar de novo poderia mexer no que está sendo escrito. */
const READING = new Set(["/", "/tarefas", "/calendario", "/financas", "/senhas", "/academia"]);

/** Cuida da volta ao app: dados velhos são buscados de novo, rascunhos vencidos somem e os avisos seguem com esta conta. */
export function SessionCare({ userId }: { userId: string }) {
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    clearDrafts(false);
    void keepPush(userId);
  }, [userId]);

  useEffect(() => {
    if (!READING.has(path)) return;
    let seen = Date.now();
    function onChange() {
      if (document.visibilityState !== "visible") {
        seen = Date.now();
        return;
      }
      // com um painel aberto, espera a próxima volta
      if (!navigator.onLine || Date.now() - seen < STALE_MS || document.querySelector("[role=dialog]")) return;
      seen = Date.now();
      router.refresh();
    }
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [path, router]);

  return null;
}
