"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DownloadCloud, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { importFromGoogle } from "@/lib/actions/calendar";
import { HERO_GLASS } from "@/components/immersive";
import { cn } from "@/lib/utils";
import { errorText } from "@/lib/errors";

export function GoogleImportButton({ year, month }: { year: number; month: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    try {
      const n = await importFromGoogle(year, month);
      toast.success(n > 0 ? `${n} evento(s) importado(s) do Google` : "Nada novo para importar");
      router.refresh();
    } catch (e) {
      toast.error(errorText(e, "Erro ao importar do Google"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={run}
      disabled={loading}
      aria-label="Importar do Google"
      title="Importar do Google"
      className={cn(HERO_GLASS, "w-10 justify-center px-0 sm:w-auto sm:px-4")}
    >
      {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <DownloadCloud className="h-4 w-4" />}
      <span className="hidden sm:inline">Importar do Google</span>
    </button>
  );
}
