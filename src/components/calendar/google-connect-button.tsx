"use client";

import { CalendarCheck2, Link2, LogOut } from "lucide-react";
import { disconnectGoogle } from "@/lib/actions/google";
import { HERO_GLASS } from "@/components/immersive";
import { cn } from "@/lib/utils";

export function GoogleConnectButton({ connected, email }: { connected: boolean; email: string | null }) {
  if (connected) {
    return (
      <div className={cn(HERO_GLASS, "gap-2 pr-3")}>
        <CalendarCheck2 className="h-4 w-4 shrink-0 text-emerald-300" />
        <span className="max-w-[160px] truncate text-white/90" title={email ?? ""}>
          {email ?? "Google conectado"}
        </span>
        <form action={disconnectGoogle}>
          <button type="submit" className="text-white/60 hover:text-red-300" title="Desconectar">
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    );
  }
  return (
    <a
      href="/api/google/connect"
      className={HERO_GLASS}
    >
      <Link2 className="h-4 w-4" /> Conectar Google Agenda
    </a>
  );
}
