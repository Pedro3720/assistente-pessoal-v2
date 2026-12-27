"use client";

import { useState } from "react";
import { Fingerprint } from "lucide-react";
import { toast } from "sonner";
import { HERO_SOLID } from "@/components/immersive";
import { unlockWithBiometric, disableVaultProtection } from "@/lib/passwords/biometric";
import { errorText } from "@/lib/errors";

export function VaultLock({
  onUnlock,
  onDisable,
}: {
  onUnlock: () => void;
  onDisable: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  async function unlock() {
    setBusy(true);
    try {
      await unlockWithBiometric();
      onUnlock();
    } catch (e) {
      toast.error(errorText(e, "Não foi possível desbloquear"));
      setShowHelp(true);
    } finally {
      setBusy(false);
    }
  }

  function disable() {
    disableVaultProtection();
    onDisable();
    toast.success("Proteção desativada");
  }

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center text-white">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/12">
        <Fingerprint className="h-7 w-7 text-white" />
      </div>
      <div>
        <p className="text-base font-semibold">Cofre bloqueado</p>
        <p className="mt-1 text-sm text-white/65">Use o Face ID para ver suas senhas.</p>
      </div>
      <button
        onClick={unlock}
        disabled={busy}
        className={HERO_SOLID}
      >
        {busy ? "Aguardando..." : "Desbloquear com Face ID"}
      </button>

      {!showHelp ? (
        <button
          onClick={() => setShowHelp(true)}
          className="text-xs text-white/65 underline underline-offset-2 hover:text-white"
        >
          Problemas com o Face ID?
        </button>
      ) : (
        <div className="max-w-xs space-y-2">
          <p className="text-xs text-white/65">
            Se a biometria não funcionar neste dispositivo, você pode desativar a proteção do cofre.
          </p>
          <button
            onClick={disable}
            className="text-xs font-medium text-red-300 underline underline-offset-2"
          >
            Desativar proteção
          </button>
        </div>
      )}
    </div>
  );
}
