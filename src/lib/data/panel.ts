import { createClient } from "@/lib/supabase/server";

export interface PanelKeyInfo { created_at: string; last_used_at: string | null }

/** Datas da chave, nunca o hash. Sem chave ou sem a migração 0032: null. */
export async function getPanelKey(): Promise<PanelKeyInfo | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("panel_keys").select("created_at, last_used_at").maybeSingle();
  if (error) {
    console.error("getPanelKey falhou:", error.message);
    return null;
  }
  return data as PanelKeyInfo | null;
}
