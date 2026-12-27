import { clearDrafts } from "@/lib/drafts";
import { clearPageCache } from "@/lib/pwa/offline";
import { stopPushHere } from "@/lib/push/client";

/** Ao tocar em Sair: nada da conta fica neste aparelho, nem páginas guardadas, nem rascunhos, nem avisos chegando. */
export function leaveAccount(): void {
  clearPageCache();
  clearDrafts(true);
  void stopPushHere();
}
