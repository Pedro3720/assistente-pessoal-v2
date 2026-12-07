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
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-sm font-medium text-white backdrop-blur-md hover:bg-white/20",
        className
      )}
    >
      <ImageIcon className="h-4 w-4" />
      Fundo
    </button>
  );
}
