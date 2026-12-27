import { NextResponse, type NextRequest } from "next/server";
import { bearerKey } from "@/lib/panel/key";
import { readPanel } from "@/lib/panel/service";
import { clientNetwork, rateLimitOk } from "@/lib/ratelimit";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Dia de hoje para o painel do celular (TelaDois). Só leitura; a chave é criada no Perfil. */
export async function GET(req: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (!(await rateLimitOk("panelRead", await clientNetwork()))) {
    return NextResponse.json({ error: "muitos pedidos" }, { status: 429, headers });
  }
  const { status, body } = await readPanel(createAdminClient(), bearerKey(req.headers.get("authorization")), new Date());
  return NextResponse.json(body, { status, headers });
}
