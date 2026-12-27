"use client";

import { CalendarCheck2, Link2, LogOut } from "lucide-react";
import { disconnectGoogle } from "@/lib/actions/google";
import { HERO_GLASS } from "@/components/immersive";
import { cn } from "@/lib/utils";

export function GoogleConnectButton({ connected, email }: { connected: boolean; email: string | null }) {
  if (connected) {
    return (
      <div className={cn(HERO_GLASS, "gap-2 px-3")}>
        <CalendarCheck2 aria-label="Google conectado" className="h-4 w-4 shrink-0 text-emerald-300" />
        <span className="hidden max-w-[160px] truncate text-white/90 sm:inline" title={email ?? ""}>
          {email ?? "Google conectado"}
        </span>
        <form action={disconnectGoogle}>
          <button
            type="submit"
            aria-label="Desconectar Google"
            className="tap-44 grid h-8 w-8 place-items-center text-white/60 hover:text-red-300"
            title="Desconectar"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    );
  }
  return (
    <a
      href="/api/google/connect"
      aria-label="Conectar Google Agenda"
      title="Conectar Google Agenda"
      className={cn(HERO_GLASS, "w-10 justify-center px-0 sm:w-auto sm:px-4")}
    >
      <Link2 className="h-4 w-4" />
      <span className="hidden sm:inline">Conectar Google Agenda</span>
    </a>
  );
}
