"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Trash2, Check, RotateCcw, Mail, Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { adminSetSuggestionStatus, adminDeleteSuggestion } from "@/lib/actions/suggestion";
import { GlassCard, GlassEmpty, PillTabs, ROW, useConfirm } from "@/components/immersive";
import { cn } from "@/lib/utils";
import { formatDateBR } from "@/lib/dates";
import type { SuggestionWithAuthor } from "@/types/suggestion";

/** Imagens de uma sugestão (usa image_urls; cai para image_url em linhas antigas). */
function imagesOf(s: SuggestionWithAuthor): string[] {
  if (s.image_urls?.length) return s.image_urls;
  return s.image_url ? [s.image_url] : [];
}

export function AdminSuggestionsView({ suggestions }: { suggestions: SuggestionWithAuthor[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [filter, setFilter] = useState<"todas" | "aberto" | "feito">("todas");

  const shown = suggestions.filter((s) => filter === "todas" || s.status === filter);

  async function toggle(s: SuggestionWithAuthor) {
    try {
      await adminSetSuggestionStatus(s.id, s.status === "feito" ? "aberto" : "feito");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro");
    }
  }

  async function remove(id: number) {
    if (!(await confirm({ title: "Excluir esta sugestão do usuário?" }))) return;
    try {
      await adminDeleteSuggestion(id);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro");
    }
  }

  return (
    <div className="space-y-5">
      <PillTabs
        label="Filtrar sugestões"
        value={filter}
        onChange={setFilter}
        items={[
          { value: "todas", label: "Todas" },
          { value: "aberto", label: "Abertas" },
          { value: "feito", label: "Feitas" },
        ]}
      />

      <GlassCard title="Enviadas pelos usuários" body="list">
        {shown.length === 0 ? (
          <GlassEmpty lottie="/lottie/empty-suggestions.lottie" text="Nenhuma sugestão." />
        ) : (
          shown.map((s) => {
            const imgs = imagesOf(s);
            return (
              <div key={s.id} className={cn(ROW, "flex-wrap items-start px-3 py-3")}>
                {imgs.length > 0 ? (
                  <Image src={imgs[0]} alt="" width={48} height={48} unoptimized className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/12">
                    <Lightbulb className="h-4 w-4" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${s.status === "feito" ? "bg-emerald-400/15 text-emerald-300" : "bg-amber-400/15 text-amber-300"}`}>
                      {s.status === "feito" ? "Feito" : "Aberto"}
                    </span>
                    <h3 className={`truncate text-sm font-medium ${s.status === "feito" ? "text-white/60 line-through" : ""}`}>{s.title}</h3>
                  </div>
                  {s.description && <p className="mt-1 break-words whitespace-pre-wrap text-sm text-white/60">{s.description}</p>}
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-white/60">
                    <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" />{s.author_email}</span>
                    {s.author_name && <span>· {s.author_name}</span>}
                    <span>· {formatDateBR(s.created_at.slice(0, 10))}</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button onClick={() => toggle(s)} className="rounded-lg p-2 text-white/60 hover:bg-white/10" title={s.status === "feito" ? "Reabrir" : "Marcar feito"}>
                    {s.status === "feito" ? <RotateCcw className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                  </button>
                  <button onClick={() => remove(s.id)} className="rounded-lg p-2 text-white/60 hover:bg-white/10" title="Excluir">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {imgs.length > 0 && (
                  <div className="flex w-full flex-wrap gap-2 pl-[60px]">
                    {imgs.map((url, i) => (
                      <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="block">
                        <Image src={url} alt={`print ${i + 1}`} width={64} height={64} unoptimized className="h-16 w-16 rounded-lg object-cover" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </GlassCard>
    </div>
  );
}
