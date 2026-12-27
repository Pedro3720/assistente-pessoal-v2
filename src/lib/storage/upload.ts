import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { UserError } from "@/lib/errors";
import { enforceRate } from "@/lib/ratelimit";
import { imageTypeOf } from "./image-type";

// Teto secundario no servidor. O limite real do request e o bodySizeLimit (4MB)
// das Server Actions (next.config.ts); aqui barramos por arquivo com folga.
const MAX_BYTES = 5 * 1024 * 1024;

/** Sobe uma imagem para {bucket}/{userId}/... e devolve a URL pública. */
export async function uploadImageFile(
  supabase: SupabaseClient,
  bucket: string,
  userId: string,
  file: File
): Promise<string> {
  await enforceRate("upload", userId, "Muitos envios de imagem em pouco tempo. Aguarde um pouco.");

  if (file.size > MAX_BYTES) {
    throw new UserError("Imagem muito grande (máximo 5 MB).");
  }
  // Vale o conteúdo, não o nome nem o tipo declarado: os dois vêm de quem envia.
  const type = imageTypeOf(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!type) {
    throw new UserError("Este arquivo não é uma imagem. Envie JPG, PNG, WEBP ou GIF.");
  }

  const path = `${userId}/${Date.now()}-${randomUUID().slice(0, 8)}.${type.ext}`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { upsert: true, contentType: type.mime });
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}
