"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { hashPanelKey, newPanelKey } from "@/lib/panel/key";

/** Cria a chave (ou troca a que existe) e a devolve: é a única vez em que ela aparece. */
export async function createPanelKey(): Promise<string> {
  const { supabase, userId } = await requireUser();
  const key = newPanelKey();
  const { error } = await supabase
    .from("panel_keys")
    .upsert({ user_id: userId, key_hash: hashPanelKey(key), created_at: new Date().toISOString(), last_used_at: null });
  if (error) throw new Error(error.message);
  revalidatePath("/perfil");
  return key;
}

export async function revokePanelKey(): Promise<void> {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("panel_keys").delete().eq("user_id", userId);
  if (error) throw new Error(error.message);
  revalidatePath("/perfil");
}
