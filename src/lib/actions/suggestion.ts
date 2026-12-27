"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { idParam } from "@/lib/validation/common";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertAdmin } from "@/lib/auth/admin";
import { suggestionInput, suggestionStatus } from "@/lib/validation/suggestion";
import { uploadImageFile } from "@/lib/storage/upload";
import { parseInput } from "@/lib/validation/parse";
import { UserError } from "@/lib/errors";

const MAX_IMAGES = 6;

export async function createSuggestion(formData: FormData): Promise<void> {
  const { supabase, userId } = await requireUser();

  // Confere o texto antes de enviar as fotos: um título inválido não deixa imagem solta no armazenamento.
  const text = parseInput(suggestionInput, {
    title: formData.get("title"),
    description: (formData.get("description") as string) || null,
  });
  const files = formData
    .getAll("image_files")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_IMAGES) throw new UserError(`Envie no máximo ${MAX_IMAGES} fotos.`);
  const image_urls: string[] = [];
  for (const file of files) {
    image_urls.push(await uploadImageFile(supabase, "suggestions", userId, file));
  }

  const { error } = await supabase
    .from("suggestions")
    .insert({ ...text, image_url: image_urls[0] ?? null, image_urls, user_id: userId });
  if (error) throw new Error(error.message);
  revalidatePath("/sugestoes");
}

export async function setSuggestionStatus(id: number, status: unknown): Promise<void> {
  const rowId = parseInput(idParam, id);
  const value = parseInput(suggestionStatus, status);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("suggestions").update({ status: value }).eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidatePath("/sugestoes");
}

export async function deleteSuggestion(id: number): Promise<void> {
  const rowId = parseInput(idParam, id);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("suggestions").delete().eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidatePath("/sugestoes");
}

export async function adminSetSuggestionStatus(id: number, status: unknown): Promise<void> {
  await assertAdmin();
  const rowId = parseInput(idParam, id);
  const value = parseInput(suggestionStatus, status);
  const admin = createAdminClient();
  const { error } = await admin.from("suggestions").update({ status: value }).eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/sugestoes");
}

export async function adminDeleteSuggestion(id: number): Promise<void> {
  await assertAdmin();
  const rowId = parseInput(idParam, id);
  const admin = createAdminClient();
  const { error } = await admin.from("suggestions").delete().eq("id", rowId);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/sugestoes");
}
