"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, Upload, Tags, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { PageHero, HeroAction, HERO_GLASS, GlassSheet } from "@/components/immersive";
import { ensureDefaultCategories } from "@/lib/actions/finance";
import { ImportModal } from "./import-modal";
import { TransactionFormSheet } from "./transaction-form-sheet";
import type { BankWithBalance, CardWithInvoice, Category, CategoryRule } from "@/types/finance";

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

  // até a Task 9: Categorias e regras ainda não tem janela
  useEffect(() => {
    if (catsOpen) {
      toast.info("Disponível na próxima etapa");
      setCatsOpen(false);
    }
  }, [catsOpen]);

  function goMonth(o: number) {
    const p = new URLSearchParams(params.toString());
    if (o) p.set("m", String(o));
    else p.delete("m");
    router.push(`/financas?${p.toString()}`);
  }

  // span (não div): o status do PageHero fica dentro de um <p>
  const monthNav = (
    <span className="inline-flex items-center gap-1 align-middle">
      <button type="button" onClick={() => goMonth(offset - 1)} aria-label="Mês anterior" className="grid h-8 w-8 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[8.5rem] select-none text-center text-sm font-medium text-white/90">{monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}</span>
      <button type="button" onClick={() => goMonth(offset + 1)} aria-label="Próximo mês" className="grid h-8 w-8 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white">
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
            <button type="button" aria-label="Mais ações" onClick={() => setMoreOpen(true)} className={`${HERO_GLASS} md:hidden`}>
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
          </div>
        </GlassSheet>
      )}

      {importOpen && <ImportModal banks={banks} cards={cards} categories={categories} onClose={() => setImportOpen(false)} />}
      {newOpen && <TransactionFormSheet banks={banks} cards={cards} categories={categories} defaultDate={defaultDate} onClose={() => setNewOpen(false)} />}
      {/* catsOpen: CategoriesRulesSheet (Task 9). rules: usado pela Task 9. */}
    </>
  );
}
