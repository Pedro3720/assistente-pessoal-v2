"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Trash2, Unlink } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter } from "@/components/immersive";
import { syncPluggyItem, disconnectPluggyItem } from "@/lib/actions/pluggy";
import { formatDateBR } from "@/lib/dates";
import type { PluggyItem } from "@/types/finance";
import { errorText } from "@/lib/errors";

/**
 * Conexões de Open Finance dentro do card de contas.
 *
 * O botão de sincronizar é o caminho de desenvolvimento: como o webhook da
 * Pluggy não alcança localhost, é ele que traz as novidades. Em produção o
 * webhook e o cron fazem isso sozinhos, e o botão vira apenas um atalho.
 */
export function PluggyConnections({ items }: { items: PluggyItem[] }) {
  const router = useRouter();
  const [sincronizando, setSincronizando] = useState<string | null>(null);
  const [desconectando, setDesconectando] = useState<PluggyItem | null>(null);
  const [apagando, setApagando] = useState(false);

  if (items.length === 0) return null;

  async function desconectar(item: PluggyItem, apagarTransacoes: boolean) {
    setApagando(true);
    try {
      await disconnectPluggyItem(item.item_id, apagarTransacoes);
      setDesconectando(null);
      toast.success(
        apagarTransacoes
          ? "Banco desconectado e transações apagadas."
          : "Banco desconectado. O histórico foi mantido."
      );
      router.refresh();
    } catch (e) {
      toast.error(errorText(e, "Erro ao desconectar."));
    } finally {
      setApagando(false);
    }
  }

  async function sincronizar(itemId: string) {
    setSincronizando(itemId);
    const aviso = toast.loading("Buscando novidades no banco...");
    try {
      const r = await syncPluggyItem(itemId);
      if (r.contas === 0) {
        toast.warning(
          "O banco ainda está preparando os dados. Tente de novo em alguns instantes.",
          { id: aviso }
        );
      } else {
        toast.success(
          `${r.contas} ${r.contas === 1 ? "conta" : "contas"} e ${r.transacoes} ${
            r.transacoes === 1 ? "transação nova" : "transações novas"
          }.`,
          { id: aviso }
        );
      }
      router.refresh();
    } catch (e) {
      toast.error(errorText(e, "Erro ao sincronizar."), { id: aviso });
    } finally {
      setSincronizando(null);
    }
  }

  return (
    <div className="space-y-1.5 border-t border-white/10 pt-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-white/55">Bancos conectados</p>
      {items.map((it) => (
        <div key={it.item_id} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm text-white">
            {it.connector_name ?? "Banco"}
            <span className="ml-2 text-xs text-white/60">
              {it.last_synced_at
                ? `sincronizado em ${formatDateBR(it.last_synced_at.slice(0, 10))}`
                : "ainda não sincronizado"}
            </span>
          </span>
          <button
            type="button"
            onClick={() => sincronizar(it.item_id)}
            disabled={sincronizando !== null}
            className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-white/85 transition-colors hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${sincronizando === it.item_id ? "animate-spin" : ""}`} />
            {sincronizando === it.item_id ? "Sincronizando..." : "Sincronizar"}
          </button>
          <button
            type="button"
            onClick={() => setDesconectando(it)}
            aria-label={`Desconectar ${it.connector_name ?? "banco"}`}
            title="Desconectar"
            className="shrink-0 rounded-full p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-red-300"
          >
            <Unlink className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}

      {desconectando && (
        <GlassSheet
          title="Desconectar banco"
          onClose={() => setDesconectando(null)}
          footer={
            <SheetFooter
              danger={{ label: "Apagar as transações", icon: Trash2, onClick: () => desconectar(desconectando, true) }}
              secondary={{ label: "Cancelar" }}
              primary={{ label: "Manter o histórico", onClick: () => desconectar(desconectando, false), disabled: apagando }}
            />
          }
        >
          <div className="space-y-4">
            <p className="text-sm text-white/70">
              A conexão com <strong className="text-white">{desconectando.connector_name ?? "o banco"}</strong> será
              encerrada e nenhuma movimentação nova será lida. As contas continuam no app, sem
              sincronização automática.
            </p>
            <p className="text-sm text-white/70">
              O que fazer com as transações que já foram importadas? Manter o histórico guarda tudo.
              Apagar remove as transações importadas por essa conexão.
            </p>
          </div>
        </GlassSheet>
      )}
    </div>
  );
}
