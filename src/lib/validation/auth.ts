import { z } from "zod";

export const resetRequestInput = z.object({
  email: z.string().trim().max(320).email("E-mail inválido"),
});
export type ResetRequestInput = z.infer<typeof resetRequestInput>;

export const MIN_PASSWORD = 8;

/** Senha nova. O limite de 72 é o do Supabase (bcrypt ignora o resto). Quem já tem senha menor continua entrando. */
export const newPassword = z
  .string()
  .min(MIN_PASSWORD, `A senha precisa de ao menos ${MIN_PASSWORD} caracteres`)
  .max(72, "A senha pode ter até 72 caracteres");

export const passwordInput = z.object({
  password: newPassword,
});
export type PasswordInput = z.infer<typeof passwordInput>;
