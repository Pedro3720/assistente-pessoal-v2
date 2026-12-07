"use client";

import { Modal } from "@/components/ui/modal";
import { AppearancePicker } from "./appearance-picker";

export function AppearanceSheet({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Fundo" onClose={onClose} backdrop="light">
      <AppearancePicker />
    </Modal>
  );
}
