import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth/user";
import { parseAppearance } from "@/lib/appearance/schema";
import type { Profile } from "@/types/profile";

/** Memoizado por requisição: layout e página dividem a mesma leitura. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getAuthUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, phone, avatar_url, appearance")
    .eq("id", user.id)
    .maybeSingle();
  if (error) {
    // Perfil é "chrome" (nome/avatar). Se a leitura falhar (ex.: tabela ainda
    // não migrada), degrada para null em vez de derrubar toda a área logada.
    console.error("getProfile falhou:", error.message);
    return null;
  }
  if (!data) return null;
  return { ...(data as Omit<Profile, "appearance">), appearance: parseAppearance(data.appearance) };
});
