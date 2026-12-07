import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const MARK = "/storage/v1/object/public/backgrounds/";

/** Apaga do bucket a foto de fundo indicada pela URL pública. Falha em silêncio. */
export async function removeStoredBackground(supabase: SupabaseClient, publicUrl: string): Promise<void> {
  const i = publicUrl.indexOf(MARK);
  if (i < 0) return;
  const path = decodeURIComponent(publicUrl.slice(i + MARK.length));
  const { error } = await supabase.storage.from("backgrounds").remove([path]);
  if (error) console.error("removeStoredBackground falhou:", error.message);
}
