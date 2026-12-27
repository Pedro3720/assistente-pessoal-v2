import { toast } from "sonner";
import { logout } from "@/lib/actions/auth";
import { clearDrafts } from "@/lib/drafts";
import { errorText, SESSION_ENDED } from "@/lib/errors";
import { clearPageCache } from "@/lib/pwa/offline";
import { stopPushHere } from "@/lib/push/client";

/**
 * Botão Sair. Só depois que o servidor confirma, nada da conta fica neste aparelho: nem páginas guardadas, nem
 * rascunhos, nem avisos chegando. Sem conexão, avisa e não apaga nada, porque a conta continua aberta.
 */
export async function leaveAccount(e: { preventDefault: () => void }): Promise<void> {
  e.preventDefault();
  try {
    await logout();
  } catch (err) {
    const text = errorText(err, "Não foi possível sair agora. Tente de novo em instantes.");
    // a sessão já tinha acabado (saiu por outro aparelho): é só limpar e ir para o login
    if (text !== SESSION_ENDED) {
      toast.error(text);
      return;
    }
  }
  clearPageCache();
  clearDrafts(true);
  await Promise.race([stopPushHere(), new Promise((ok) => setTimeout(ok, 1500))]);
  window.location.assign("/login"); // recarrega tudo: nada da conta fica na memória
}
