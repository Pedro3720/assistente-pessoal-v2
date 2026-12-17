"use client";

import { useEffect, useRef } from "react";
import { Link } from "next-view-transitions";
import { usePathname } from "next/navigation";
import { Dumbbell } from "lucide-react";
import { toast } from "sonner";
import { saveWorkout } from "@/lib/actions/gym";
import { formatClock } from "@/lib/gym/rest-timer";
import { loadPending, removePending } from "@/lib/gym/storage";
import { cn } from "@/lib/utils";
import { useActiveWorkoutSnapshot, useNow } from "./use-workout";

/**
 * Faixa "Treino em andamento" (leva de volta ao treino). `variant` "mobile": flutua acima da barra
 * de baixo; "sidebar": no rodapé da barra lateral do PC (só ícone quando recolhida).
 * A versão mobile também envia os treinos que ficaram na fila sem internet.
 */
export function WorkoutBanner({ userId, variant, collapsed = false }: { userId: string; variant: "mobile" | "sidebar"; collapsed?: boolean }) {
  const pathname = usePathname();
  const w = useActiveWorkoutSnapshot(userId);
  const now = useNow(Boolean(w));
  if (variant === "mobile") return <PendingSync userId={userId} hidden={!w || pathname.startsWith("/academia/treino")} label={w?.title} startedAt={w?.started_at} now={now} />;
  if (!w || pathname.startsWith("/academia/treino")) return null;
  const elapsed = formatClock((now - new Date(w.started_at).getTime()) / 1000);
  return (
    <Link
      href="/academia/treino"
      title={`Treino em andamento: ${w.title}`}
      className={cn(
        "mb-3 flex items-center gap-2.5 rounded-2xl bg-emerald-500/25 px-3 py-2.5 text-white transition-colors hover:bg-emerald-500/35",
        collapsed && "md:justify-center md:px-0"
      )}
    >
      <Dumbbell className="h-4 w-4 shrink-0" />
      <span className={cn("min-w-0 flex-1 leading-tight", collapsed && "md:hidden")}>
        <span className="block truncate text-xs font-semibold">Treino em andamento</span>
        <span className="block truncate text-[11px] text-white/75 tabular-nums">
          {w.title}, {elapsed}
        </span>
      </span>
    </Link>
  );
}

function PendingSync({ userId, hidden, label, startedAt, now }: { userId: string; hidden: boolean; label?: string; startedAt?: string; now: number }) {
  const running = useRef(false);

  // envia a fila de treinos guardados sem internet: ao abrir e quando a conexão volta
  useEffect(() => {
    async function flush() {
      if (running.current || !navigator.onLine) return;
      const list = loadPending(userId);
      if (list.length === 0) return;
      running.current = true;
      for (const p of list) {
        try {
          await saveWorkout(p.payload);
          removePending(userId, p.payload.client_id);
          toast.success(`Treino "${p.payload.title}" enviado`);
        } catch {
          break; // tenta de novo na próxima vez
        }
      }
      running.current = false;
    }
    flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [userId]);

  if (hidden || !label || !startedAt) return null;
  return (
    <Link
      href="/academia/treino"
      data-hide-on-keyboard=""
      data-anchor-bottom=""
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-40 flex items-center gap-3 rounded-full border border-white/15 bg-emerald-600/80 px-4 py-2.5 text-white shadow-xl backdrop-blur-xl md:hidden"
    >
      <Dumbbell className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold">Treino em andamento: {label}</span>
      <span className="text-sm tabular-nums text-white/85">{formatClock((now - new Date(startedAt).getTime()) / 1000)}</span>
    </Link>
  );
}
