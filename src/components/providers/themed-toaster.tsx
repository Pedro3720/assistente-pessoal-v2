"use client";

import { Toaster } from "sonner";

export function ThemedToaster() {
  return (
    <Toaster
      position="top-right"
      richColors
      theme="dark"
    />
  );
}
