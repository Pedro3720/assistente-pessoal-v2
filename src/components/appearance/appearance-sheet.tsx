"use client";

import { GlassSheet } from "@/components/immersive";
import { AppearancePicker } from "./appearance-picker";

export function AppearanceSheet({ onClose }: { onClose: () => void }) {
  return (
    <GlassSheet title="Fundo" onClose={onClose} backdrop="light">
      <AppearancePicker />
    </GlassSheet>
  );
}
