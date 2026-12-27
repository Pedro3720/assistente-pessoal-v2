import { z } from "zod";

export const passwordInput = z.object({
  title: z.string().trim().min(1, "Título obrigatório").max(120),
  username: z.string().trim().max(320).nullable().default(null),
  password: z.string().max(1000).default(""), // texto puro na entrada; criptografado na action
  url: z.string().trim().max(2048).nullable().default(null),
  notes: z.string().trim().max(8000).nullable().default(null),
});
export type PasswordInput = z.infer<typeof passwordInput>;
