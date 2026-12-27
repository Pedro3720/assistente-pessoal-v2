"use client";

import { Toaster } from "sonner";

export function ThemedToaster() {
  return (
    <Toaster
      position="top-right"
      richColors
      theme="dark"
      // abaixo do recorte da câmera do iPhone
      mobileOffset={{ top: "calc(env(safe-area-inset-top) + 16px)" }}
    />
  );
}
