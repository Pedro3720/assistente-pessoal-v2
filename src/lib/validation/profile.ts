import { z } from "zod";
import { newPassword } from "./auth";

export const profileInput = z.object({
  display_name: z.string().trim().min(1, "Informe um nome").max(80),
  phone: z.string().trim().max(30).nullable().default(null),
  avatar_url: z.string().trim().max(500).nullable().default(null),
});
export type ProfileInput = z.infer<typeof profileInput>;

export const signupInput = profileInput.extend({
  email: z.string().trim().max(320).email("E-mail inválido"),
  password: newPassword,
});
export type SignupInput = z.infer<typeof signupInput>;
