"use client";

import { useActionState } from "react";
import { unstable_rethrow } from "next/navigation";
import type { AuthState } from "@/lib/actions/auth";
import { errorText } from "@/lib/errors";

/** Formulário de entrada: a queda da internet vira mensagem, com o que foi digitado de volta nos campos. */
export function useAuthForm(action: (prev: AuthState, formData: FormData) => Promise<AuthState>, fallback: string) {
  return useActionState<AuthState, FormData>(async (prev, formData) => {
    try {
      return await action(prev, formData);
    } catch (e) {
      unstable_rethrow(e);
      const values: Record<string, string> = {};
      for (const [k, v] of formData) if (typeof v === "string" && k !== "password" && !k.startsWith("$")) values[k] = v;
      return { error: errorText(e, fallback), values };
    }
  }, null);
}
