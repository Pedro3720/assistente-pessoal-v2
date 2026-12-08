import type { InputHTMLAttributes } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

/** Campo de vidro (busca, formulários das áreas e das telas de entrada). */
export const GLASS_FIELD =
  "h-auto w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-sm text-white placeholder:text-white/50 outline-none transition-colors focus:ring-0 focus:border-white/40 focus-visible:ring-2 focus-visible:ring-white/40 [color-scheme:dark]";

export function SearchField({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative">
      <Search className="absolute left-3.5 top-1/2 pointer-events-none z-10 h-4 w-4 -translate-y-1/2 text-white/60" />
      <input {...props} className={cn(GLASS_FIELD, "pl-10 backdrop-blur-md", className)} />
    </div>
  );
}
