"use server";

import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { pushEndpointParam } from "@/lib/validation/common";
import { pushSubscriptionInput } from "@/lib/validation/notifications";
import { parseInput } from "@/lib/validation/parse";

export async function savePushSubscription(raw: unknown) {
  const input = parseInput(pushSubscriptionInput, raw);
  const { supabase, userId } = await requireUser();
  // O aparelho pode ter sido de outra conta: quem está com ele agora passa a receber, e a conta antiga para.
  const { error: takeError } = await createAdminClient()
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", input.endpoint)
    .neq("user_id", userId);
  if (takeError) throw new Error(takeError.message);
  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: userId,
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
    },
    { onConflict: "endpoint" }
  );
  if (error) throw new Error(error.message);
}

export async function deletePushSubscription(endpoint: string) {
  const ep = parseInput(pushEndpointParam, endpoint);
  const { supabase } = await requireUser();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", ep);
  if (error) throw new Error(error.message);
}
