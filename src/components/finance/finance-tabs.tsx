"use client";

import { useRouter } from "next/navigation";
import { PillTabs } from "@/components/immersive";

export type Aba = "resumo" | "lancamentos" | "contas" | "proximos";

/** URL de uma aba de Finanças mantendo o mês visto (e filtros extras, como conta). */
export function financeHref(aba: Aba, offset: number, extra: Record<string, string> = {}): string {
  const p = new URLSearchParams({ aba });
  if (offset) p.set("m", String(offset));
  for (const [k, v] of Object.entries(extra)) p.set(k, v);
  return `/financas?${p.toString()}`;
}

/** As quatro abas de Finanças, por URL (?aba=). */
export function FinanceTabs({ aba, offset, pending }: { aba: Aba; offset: number; pending: number }) {
  const router = useRouter();
  return (
    <PillTabs<Aba>
      label="Seções de Finanças"
      value={aba}
      onChange={(v) => router.push(financeHref(v, offset))}
      items={[
        { value: "resumo", label: "Resumo" },
        { value: "lancamentos", label: pending > 0 ? `Lançamentos · ${pending} para revisar` : "Lançamentos" },
        { value: "contas", label: "Contas e cartões" },
        { value: "proximos", label: "Próximos" },
      ]}
    />
  );
}
