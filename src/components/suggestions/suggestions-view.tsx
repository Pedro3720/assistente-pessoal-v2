"use client";

import { useState } from "react";
import Image from "next/image";
import { Plus, Trash2, Check, RotateCcw, Paperclip, X, Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { GlassCard, GlassEmpty, ROW, HERO_GLASS, HERO_SOLID, GLASS_FIELD, useConfirm } from "@/components/immersive";
import { cn } from "@/lib/utils";
import { resizeImage } from "@/lib/images";
import { createSuggestion, setSuggestionStatus, deleteSuggestion } from "@/lib/actions/suggestion";
import { formatDateBR } from "@/lib/dates";
import { useDraft } from "@/hooks/use-draft";
import type { Suggestion } from "@/types/suggestion";
import { errorText } from "@/lib/errors";

/** Imagens de uma sugestão (usa image_urls; cai para image_url em linhas antigas). */
function imagesOf(s: Suggestion): string[] {
  if (s.image_urls?.length) return s.image_urls;
  return s.image_url ? [s.image_url] : [];
}

export function SuggestionsView({ suggestions }: { suggestions: Suggestion[] }) {
  const confirm = useConfirm();
  const [saving, setSaving] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  // as fotos não cabem no rascunho; o texto volta
  useDraft("sugestao:nova", "", { title, description }, (d) => {
    if (d.title !== undefined) setTitle(d.title);
    if (d.description !== undefined) setDescription(d.description);
  }, false);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = ""; // permite re-selecionar o mesmo arquivo depois
    if (picked.length === 0) return;
    const resized: File[] = [];
    for (const f of picked) {
      try {
        resized.push(await resizeImage(f, 1024, 0.85));
      } catch {
        resized.push(f);
      }
    }
    setFiles((prev) => [...prev, ...resized]);
    setPreviews((prev) => [...prev, ...resized.map((f) => URL.createObjectURL(f))]);
  }

  function removeFile(i: number) {
    URL.revokeObjectURL(previews[i]);
    setFiles((prev) => prev.filter((_, k) => k !== i));
    setPreviews((prev) => prev.filter((_, k) => k !== i));
  }

  function clearFiles() {
    previews.forEach((u) => URL.revokeObjectURL(u));
    setFiles([]);
    setPreviews([]);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("title", title);
    fd.set("description", description);
    for (const f of files) fd.append("image_files", f);

    setSaving(true);
    try {
      await createSuggestion(fd);
      toast.success("Sugestão registrada");
      setTitle("");
      setDescription("");
      clearFiles();
    } catch (err) {
      toast.error(errorText(err, "Erro ao registrar"));
    } finally {
      setSaving(false);
    }
  }

  async function toggle(s: Suggestion) {
    try {
      await setSuggestionStatus(s.id, s.status === "feito" ? "aberto" : "feito");
    } catch (e) {
      toast.error(errorText(e, "Erro"));
    }
  }

  async function remove(id: number) {
    if (!(await confirm({ title: "Excluir esta sugestão?" }))) return;
    try {
      await deleteSuggestion(id);
    } catch (e) {
      toast.error(errorText(e, "Erro"));
    }
  }

  return (
    <div className="space-y-5">
      <GlassCard title="Nova sugestão">
        <form id="sugg-form" onSubmit={handleSubmit} className="scroll-mt-24 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="title" className="text-sm font-medium text-white/85">Título</label>
            <input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} placeholder="Resumo da melhoria/problema" required className={GLASS_FIELD} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="description" className="text-sm font-medium text-white/85">Descrição</label>
            <textarea
              id="description"
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={4000}
              rows={4}
              placeholder="Explique o que gostaria de melhorar…"
              className={`${GLASS_FIELD} resize-none`}
            />
          </div>

          <div className="space-y-2">
            <label className={cn(HERO_GLASS, "w-fit cursor-pointer")}>
              <Paperclip className="h-4 w-4" /> Anexar prints
              <input type="file" accept="image/*" multiple className="hidden" onChange={onPick} />
            </label>

            {previews.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {previews.map((url, i) => (
                  <div key={url} className="group relative h-20 w-20 overflow-hidden rounded-lg border border-white/15">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`anexo ${i + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeFile(i)}
                      className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white opacity-0 transition-opacity group-hover:opacity-100"
                      title="Remover"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {previews.length > 0 && (
              <p className="text-xs text-white/60">
                {previews.length} imagem(ns) anexada(s), serão enviadas ao registrar.
              </p>
            )}
          </div>

          <button type="submit" disabled={saving} className={HERO_SOLID}>
            <Plus className="h-4 w-4" /> {saving ? "Enviando..." : "Registrar sugestão"}
          </button>
        </form>
      </GlassCard>

      <GlassCard title="Registradas" body="list">
        {suggestions.length === 0 ? (
          <GlassEmpty text="Nenhuma sugestão ainda." />
        ) : (
          suggestions.map((s) => {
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
                    <h3 className={`truncate text-sm font-medium ${s.status === "feito" ? "line-through text-white/60" : ""}`}>{s.title}</h3>
                  </div>
                  {s.description && <p className="mt-1 break-words whitespace-pre-wrap text-sm text-white/60">{s.description}</p>}
                  <p className="mt-1 text-xs text-white/60">{formatDateBR(s.created_at.slice(0, 10))}</p>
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
