import { z } from "zod";

export const suggestionInput = z.object({
  title: z.string().trim().min(1, "Informe um título").max(160),
  description: z.string().trim().max(4000).nullable().default(null),
});
export const suggestionStatus = z.enum(["aberto", "feito"]);
