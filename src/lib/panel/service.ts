import type { SupabaseClient } from "@supabase/supabase-js";
import { composeSP, spDateParts } from "@/lib/dates";
import { buildPanelDay, type PanelDay, type PanelEventRow, type PanelTaskRow } from "./day";
import { hashPanelKey } from "./key";

type Reply = { status: 200; body: PanelDay } | { status: 401 | 503; body: { error: string } };

const UNAUTHORIZED: Reply = { status: 401, body: { error: "chave inválida" } };
const UNAVAILABLE: Reply = { status: 503, body: { error: "indisponível" } };
const EVENT_COLUMNS = "title, starts_at, ends_at, all_day, repeat";

/**
 * O dia da conta dona da chave. `db` é o cliente admin (ignora o RLS), então toda leitura filtra por user_id.
 * Falha do banco nunca vira 401: no 401 o PC apaga os dados e pede um código novo.
 */
export async function readPanel(db: SupabaseClient, key: string | null, now: Date): Promise<Reply> {
  if (!key) return UNAUTHORIZED;
  const keyHash = hashPanelKey(key);
  const owner = await db.from("panel_keys").select("user_id").eq("key_hash", keyHash).maybeSingle();
  if (owner.error) return UNAVAILABLE;
  if (!owner.data) return UNAUTHORIZED;

  const userId = owner.data.user_id as string;
  const today = spDateParts(now.toISOString()).date;
  const dayEnd = `${today}T23:59:59.999-03:00`;
  const [single, repeating, tasks] = await Promise.all([
    db.from("events").select(EVENT_COLUMNS).eq("user_id", userId).eq("repeat", "none")
      .gte("starts_at", composeSP(today, "00:00")).lte("starts_at", dayEnd),
    db.from("events").select(EVENT_COLUMNS).eq("user_id", userId).neq("repeat", "none").lte("starts_at", dayEnd),
    db.from("tasks").select("title, priority, due_on").eq("user_id", userId).neq("status", "completed")
      .order("position", { ascending: true }).order("created_at", { ascending: false }),
  ]);
  if (single.error || repeating.error || tasks.error) return UNAVAILABLE;

  await db.from("panel_keys").update({ last_used_at: now.toISOString() }).eq("key_hash", keyHash);
  const events = [...(single.data ?? []), ...(repeating.data ?? [])] as PanelEventRow[];
  return { status: 200, body: buildPanelDay(events, (tasks.data ?? []) as PanelTaskRow[], today) };
}
