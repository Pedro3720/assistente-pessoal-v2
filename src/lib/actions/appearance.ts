"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/auth/session";
import { UserError } from "@/lib/errors";
import { appearanceInput, parseAppearance, type Appearance } from "@/lib/appearance/schema";
import { uploadImageFile } from "@/lib/storage/upload";
import { removeStoredBackground } from "@/lib/storage/background";

export type AppearanceResult = { ok: true; appearance: Appearance } | { ok: false; error: string };

async function readCurrent(supabase: SupabaseClient, userId: string): Promise<Appearance> {
  const { data, error } = await supabase.from("profiles").select("appearance").eq("id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return parseAppearance(data?.appearance);
}

async function save(supabase: SupabaseClient, userId: string, appearance: Appearance) {
  const { error } = await supabase.from("profiles").upsert({ id: userId, appearance });
  if (error) throw new Error(error.message);
}

// Sem revalidatePath: o layout é dinâmico e o provider já mostra o valor novo.
// Revalidar a cada mexida no controle recarregaria a página enquanto o usuário arrasta.
export async function updateAppearance(input: unknown): Promise<AppearanceResult> {
  try {
    const { supabase, userId } = await requireUser();
    const parsed = appearanceInput.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Preferência de fundo inválida." };
    const current = await readCurrent(supabase, userId);
    const next = parseAppearance({ ...parsed.data, customUrl: current.customUrl });
    await save(supabase, userId, next);
    return { ok: true, appearance: next };
  } catch (e) {
    return { ok: false, error: e instanceof UserError ? e.message : "Erro ao salvar o fundo." };
  }
}

export async function uploadBackground(formData: FormData): Promise<AppearanceResult> {
  try {
    const { supabase, userId } = await requireUser();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Escolha uma imagem." };
    const current = await readCurrent(supabase, userId);
    const url = await uploadImageFile(supabase, "backgrounds", userId, file);
    const next = parseAppearance({ ...current, mode: "photo", preset: "custom", customUrl: url });
    await save(supabase, userId, next);
    if (current.customUrl && current.customUrl !== url) await removeStoredBackground(supabase, current.customUrl);
    return { ok: true, appearance: next };
  } catch (e) {
    return { ok: false, error: e instanceof UserError ? e.message : "Não foi possível enviar a foto." };
  }
}
