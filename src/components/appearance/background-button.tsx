"use client";

import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppearance } from "./appearance-provider";

export function BackgroundButton({ className }: { className?: string }) {
  const { openSheet } = useAppearance();
  return (
    <button
      type="button"
      onClick={openSheet}
      aria-label="Fundo"
      title="Fundo"
      className={cn(
        "inline-flex h-10 w-10 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-0 text-sm font-medium text-white backdrop-blur-md hover:bg-white/20 sm:w-auto sm:px-4",
        className
      )}
    >
      <ImageIcon className="h-4 w-4" />
      <span className="hidden sm:inline">Fundo</span>
    </button>
  );
}
