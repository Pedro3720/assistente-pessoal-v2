"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, Upload, Tags, MoreHorizontal, Trash2 } from "lucide-react";
import { PageHero, HeroAction, HERO_GLASS, GlassSheet } from "@/components/immersive";
import { ensureDefaultCategories } from "@/lib/actions/finance";
import { CategoriesRulesSheet } from "./categories-rules-sheet";
import { ResetFinanceSheet } from "./reset-finance-sheet";
import { TransactionFormSheet } from "./transaction-form-sheet";
import type { BankWithBalance, CardWithInvoice, Category, CategoryRule } from "@/types/finance";

// Leitor de PDF, OFX e planilha: só baixa quando a pessoa abre a importação.
const ImportModal = dynamic(() => import("./import-modal").then((m) => m.ImportModal), { ssr: false });

export function FinanceHeader({
  monthLabel,
  offset,
  banks,
  cards,
  categories,
  rules,
  defaultDate,
}: {
  monthLabel: string;
  offset: number;
  banks: BankWithBalance[];
  cards: CardWithInvoice[];
  categories: Category[];
  rules: CategoryRule[];
  defaultDate: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [newOpen, setNewOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  // ação rápida "Nova transação" (/financas?new=1) abre o Novo lançamento
  useEffect(() => {
    if (params.get("new") === "1") {
      setNewOpen(true);
      const p = new URLSearchParams(params.toString());
      p.delete("new");
      router.replace(`/financas${p.size ? `?${p.toString()}` : ""}`);
    }
  }, [params, router]);

  // primeiro acesso: semeia as categorias padrão (o índice único impede repetição)
  useEffect(() => {
    if (categories.length === 0) ensureDefaultCategories().then(() => router.refresh()).catch(() => {});
  }, [categories.length, router]);

  function goMonth(o: number) {
    const p = new URLSearchParams(params.toString());
    if (o) p.set("m", String(o));
    else p.delete("m");
    router.push(`/financas?${p.toString()}`);
  }

  // span (não div): o status do PageHero fica dentro de um <p>
  const monthNav = (
    <span className="inline-flex items-center gap-1 align-middle">
      <button type="button" onClick={() => goMonth(offset - 1)} aria-label="Mês anterior" className="tap-44 grid h-8 w-8 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[8.5rem] select-none text-center text-sm font-medium text-white/90">{monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}</span>
      <button type="button" onClick={() => goMonth(offset + 1)} aria-label="Próximo mês" className="tap-44 grid h-8 w-8 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white">
        <ChevronRight className="h-4 w-4" />
      </button>
      {offset !== 0 && (
        <button type="button" onClick={() => goMonth(0)} className="ml-1 rounded-full px-2.5 py-1 text-xs font-medium text-white/70 hover:bg-white/15 hover:text-white">
          Hoje
        </button>
      )}
    </span>
  );

  return (
    <>
      <PageHero
        title="Finanças"
        status={monthNav}
        actions={
          <>
            <HeroAction icon={Tags} className="hidden md:inline-flex" onClick={() => setCatsOpen(true)}>
              Categorias e regras
            </HeroAction>
            <HeroAction icon={Upload} className="hidden md:inline-flex" onClick={() => setImportOpen(true)}>
              Importar
            </HeroAction>
            <HeroAction icon={Plus} variant="solid" onClick={() => setNewOpen(true)}>
              Novo lançamento
            </HeroAction>
            <button type="button" aria-label="Mais ações" onClick={() => setMoreOpen(true)} className={HERO_GLASS}>
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </>
        }
      />

      {moreOpen && (
        <GlassSheet title="Finanças" onClose={() => setMoreOpen(false)}>
          <div className="space-y-1">
            {[
              { label: "Categorias e regras", icon: Tags, run: () => setCatsOpen(true) },
              { label: "Importar extrato", icon: Upload, run: () => setImportOpen(true) },
            ].map((it) => (
              <button
                key={it.label}
                type="button"
                onClick={() => { setMoreOpen(false); it.run(); }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium text-white hover:bg-white/10"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/12"><it.icon className="h-4 w-4" /></span>
                {it.label}
              </button>
            ))}
            <div className="my-2 h-px bg-white/10" />
            <button
              type="button"
              onClick={() => { setMoreOpen(false); setResetOpen(true); }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium text-red-300 hover:bg-red-500/10"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-red-500/15"><Trash2 className="h-4 w-4" /></span>
              Zerar Finanças
            </button>
          </div>
        </GlassSheet>
      )}

      {importOpen && <ImportModal banks={banks} cards={cards} categories={categories} onClose={() => setImportOpen(false)} />}
      {newOpen && <TransactionFormSheet banks={banks} cards={cards} categories={categories} defaultDate={defaultDate} onClose={() => setNewOpen(false)} />}
      {resetOpen && <ResetFinanceSheet onClose={() => setResetOpen(false)} />}
      {catsOpen && <CategoriesRulesSheet categories={categories} rules={rules} onClose={() => setCatsOpen(false)} />}
    </>
  );
}
