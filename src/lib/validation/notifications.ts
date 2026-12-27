import { z } from "zod";
import { isPushEndpoint } from "@/lib/push/hosts";

export const pushSubscriptionInput = z.object({
  endpoint: z.string().max(2048).refine(isPushEndpoint, "Este navegador usa um serviço de avisos desconhecido."),
  keys: z.object({
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(100),
  }),
});
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionInput>;
