"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { GlassSheet, GLASS_FIELD, HERO_GLASS, useSheetClose } from "@/components/immersive";
import { getFinanceResetCounts, resetFinance, type FinanceResetCounts } from "@/lib/actions/finance-reset";
import { cn } from "@/lib/utils";
import { errorText } from "@/lib/errors";

const WORD = "ZERAR";

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Zerar Finanças: mostra o que vai sumir e só apaga depois de digitar ZERAR. */
export function ResetFinanceSheet({ onClose }: { onClose: () => void }) {
  const [counts, setCounts] = useState<FinanceResetCounts | null>(null);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const ready = counts !== null && text.trim().toUpperCase() === WORD && !saving;
  return (
    <GlassSheet title="Zerar Finanças" onClose={onClose} footer={<Footer ready={ready} saving={saving} />}>
      <Body counts={counts} setCounts={setCounts} text={text} setText={setText} setSaving={setSaving} />
    </GlassSheet>
  );
}

function Footer({ ready, saving }: { ready: boolean; saving: boolean }) {
  const close = useSheetClose();
  return (
    <div className="flex items-center justify-end gap-2">
      <button type="button" onClick={close} className={cn(HERO_GLASS, "flex-1 justify-center md:flex-none")}>
        Cancelar
      </button>
      <button
        type="submit"
        form="reset-finance"
        disabled={!ready}
        className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-red-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-400 disabled:cursor-not-allowed disabled:opacity-40 md:flex-none"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
        {saving ? "Zerando..." : "Zerar tudo"}
      </button>
    </div>
  );
}

function Body({
  counts,
  setCounts,
  text,
  setText,
  setSaving,
}: {
  counts: FinanceResetCounts | null;
  setCounts: (c: FinanceResetCounts) => void;
  text: string;
  setText: (t: string) => void;
  setSaving: (s: boolean) => void;
}) {
  const router = useRouter();
  const close = useSheetClose();
  const busy = useRef(false);
  const [countError, setCountError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    getFinanceResetCounts()
      .then(setCounts)
      .catch(() => setCountError(true));
  }, [setCounts, attempt]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (counts === null || text.trim().toUpperCase() !== WORD) return;
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    let result: { pluggyFailed: number };
    try {
      result = await resetFinance(text);
    } catch (err) {
      toast.error(errorText(err, "Erro ao zerar"));
      busy.current = false;
      setSaving(false);
      return;
    }
    toast.success("Finanças zerada");
    if (result.pluggyFailed > 0) {
      toast.warning(
        result.pluggyFailed === 1
          ? "Não deu para desligar 1 conexão no Pluggy. Confira no painel do Pluggy."
          : `Não deu para desligar ${result.pluggyFailed} conexões no Pluggy. Confira no painel do Pluggy.`,
      );
    }
    router.refresh();
    close();
  }

  return (
    <form id="reset-finance" onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-medium text-white">Isto apaga de vez:</p>
        {countError ? (
          <p className="text-sm text-white/70">
            Não foi possível contar o que será apagado.{" "}
            <button
              type="button"
              onClick={() => { setCountError(false); setAttempt((a) => a + 1); }}
              className="font-medium text-white underline underline-offset-2"
            >
              Tentar de novo
            </button>
          </p>
        ) : counts === null ? (
          <p className="flex items-center gap-2 text-sm text-white/60">
            <Loader2 className="h-4 w-4 animate-spin" /> Contando...
          </p>
        ) : (
          <ul className="space-y-1 rounded-2xl bg-white/8 px-4 py-3 text-sm text-white/85">
            <li>{plural(counts.transactions, "lançamento", "lançamentos")}</li>
            <li>{plural(counts.bills, "conta de Próximos", "contas de Próximos")}</li>
            <li>{plural(counts.cards, "cartão", "cartões")}</li>
            <li>{plural(counts.banks, "conta bancária", "contas bancárias")}</li>
            <li>{plural(counts.connections, "conexão com banco", "conexões com banco")}</li>
          </ul>
        )}
        <p className="text-sm text-red-200/90">Categorias e regras continuam. Não tem como desfazer.</p>
      </div>
      <label className="block space-y-1.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-white/55">Digite ZERAR para confirmar</span>
        <input
          className={GLASS_FIELD}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ZERAR"
        />
      </label>
    </form>
  );
}
