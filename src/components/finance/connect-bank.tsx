"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Link2, Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, SheetFooter, HERO_GLASS } from "@/components/immersive";
import { savePluggyItem } from "@/lib/actions/pluggy";
import { errorText } from "@/lib/errors";

// o widget só é baixado quando o usuário decide conectar
const PluggyConnect = dynamic(
  () => import("react-pluggy-connect").then((m) => m.PluggyConnect),
  { ssr: false }
);

type Etapa = "fechado" | "consentimento" | "widget";

/**
 * Conectar banco pelo Open Finance.
 *
 * O fluxo tem duas partes de propósito: primeiro o consentimento, explicando o
 * que será lido e deixando claro que a senha é digitada na Pluggy; depois o
 * widget. O Zênite nunca recebe, transporta ou guarda credencial bancária:
 * o navegador só recebe um Connect Token curto, emitido pelo servidor.
 */
export function ConnectBank() {
  const router = useRouter();
  const [etapa, setEtapa] = useState<Etapa>("fechado");
  const [token, setToken] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function iniciar() {
    setCarregando(true);
    try {
      const res = await fetch("/api/pluggy/connect-token", { method: "POST" });
      const dados = await res.json();
      if (!res.ok) throw new Error(dados?.error ?? "Não foi possível iniciar a conexão.");
      setToken(dados.connectToken);
      setEtapa("widget");
    } catch (e) {
      toast.error(errorText(e, "Não foi possível iniciar a conexão."));
      setEtapa("fechado");
    } finally {
      setCarregando(false);
    }
  }

  async function aoConectar(itemId: string) {
    setEtapa("fechado");
    setToken(null);
    const aviso = toast.loading("Conectando e buscando suas contas...");
    try {
      const r = await savePluggyItem(itemId);
      toast.success(
        `Banco conectado: ${r.contas} ${r.contas === 1 ? "conta" : "contas"} e ${r.transacoes} ${
          r.transacoes === 1 ? "transação" : "transações"
        }.`,
        { id: aviso }
      );
      router.refresh();
    } catch (e) {
      toast.error(errorText(e, "Erro ao salvar a conexão."), { id: aviso });
    }
  }

  return (
    <>
      <button type="button" onClick={() => setEtapa("consentimento")} className={HERO_GLASS}>
        <Link2 className="h-4 w-4" /> Conectar banco
      </button>

      {etapa === "consentimento" && (
        <GlassSheet
          title="Conectar seu banco"
          onClose={() => setEtapa("fechado")}
          footer={<SheetFooter secondary={{ label: "Cancelar" }} primary={{ label: carregando ? "Abrindo..." : "Continuar", onClick: iniciar, disabled: carregando }} />}
        >
          <div className="space-y-4">
            <div className="flex gap-3 rounded-2xl bg-white/8 p-3">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-white" />
              <p className="text-sm text-white/70">
                A senha do seu banco é digitada na tela da <strong className="text-white">Pluggy</strong>, a empresa
                autorizada pelo Banco Central que faz a conexão. O Zênite não vê, não recebe e não
                guarda a sua senha em momento nenhum.
              </p>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-white/85">O que o app vai ler:</p>
              <ul className="space-y-1.5 text-sm text-white/70">
                <li className="flex gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                  Suas contas e os saldos delas
                </li>
                <li className="flex gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                  As movimentações dos últimos 90 dias e as novas que aparecerem
                </li>
              </ul>
            </div>

            <p className="text-xs text-white/55">
              A leitura é somente consulta: nada pode ser movimentado na sua conta pelo app. Você
              pode desconectar quando quiser, e ao desconectar escolhe se apaga ou mantém as
              transações já importadas.
            </p>
          </div>
        </GlassSheet>
      )}

      {etapa === "widget" && token && (
        <PluggyConnect
          connectToken={token}
          includeSandbox={process.env.NODE_ENV !== "production"}
          language="pt"
          theme="dark"
          onSuccess={(dados: { item: { id: string } }) => aoConectar(dados.item.id)}
          onError={() => {
            toast.error("Não foi possível concluir a conexão.");
            setEtapa("fechado");
            setToken(null);
          }}
          onClose={() => {
            setEtapa("fechado");
            setToken(null);
          }}
        />
      )}
    </>
  );
}
