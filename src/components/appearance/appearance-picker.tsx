"use client";

import Image from "next/image";
import { useRef } from "react";
import { Check, Loader2, Upload } from "lucide-react";
import { PHOTO_PRESETS, SOLID_COLORS } from "@/lib/appearance/schema";
import { presetThumb } from "@/lib/appearance/resolve";
import { cn } from "@/lib/utils";
import { useAppearance } from "./appearance-provider";

function Slider({
  label,
  value,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-2 text-sm">
      <span className="flex items-center justify-between text-white/80">
        {label}
        <span className="tabular-nums text-white/50">
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-white"
      />
    </label>
  );
}

export function AppearancePicker() {
  const { appearance: a, setAppearance, uploadPhoto, uploading } = useAppearance();
  const fileRef = useRef<HTMLInputElement>(null);
  const customOn = !a.auto && a.preset === "custom";

  return (
    // @container: 4 miniaturas no painel estreito, 7 na seção larga do Perfil.
    <div className="@container space-y-5">
      <div role="radiogroup" aria-label="Tipo de fundo" className="grid grid-cols-2 rounded-xl bg-white/10 p-1 text-sm font-medium">
        {(["photo", "color"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={a.mode === m}
            onClick={() => setAppearance({ mode: m })}
            className={cn(
              "rounded-lg py-2 transition-colors",
              a.mode === m ? "bg-white text-[#0B1220]" : "text-white/70 hover:text-white"
            )}
          >
            {m === "photo" ? "Foto" : "Cor sólida"}
          </button>
        ))}
      </div>

      {a.mode === "photo" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-2 @lg:grid-cols-7">
            {PHOTO_PRESETS.map((p) => {
              const on = !a.auto && a.preset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={on}
                  aria-label={p.label}
                  onClick={() => setAppearance({ preset: p.key, auto: false })}
                  className={cn(
                    "relative aspect-[3/4] overflow-hidden rounded-xl ring-2 transition",
                    on ? "ring-white" : "ring-transparent hover:ring-white/40"
                  )}
                >
                  <Image src={presetThumb(p.key)} alt="" fill sizes="96px" className="object-cover" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1.5 pb-1 pt-4 text-left text-[11px] font-medium text-white">
                    {p.label}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={customOn}
              aria-label="Sua foto"
              onClick={() => (a.customUrl ? setAppearance({ preset: "custom", auto: false }) : fileRef.current?.click())}
              className={cn(
                "relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/30 ring-2 transition",
                customOn ? "ring-white" : "ring-transparent hover:ring-white/40"
              )}
            >
              {a.customUrl ? (
                <Image src={a.customUrl} alt="" fill sizes="96px" className="object-cover" />
              ) : (
                <Upload className="h-5 w-5 text-white/70" />
              )}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1.5 pb-1 pt-4 text-left text-[11px] font-medium text-white">
                Sua foto
              </span>
            </button>
          </div>

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-sm text-white hover:bg-white/10 disabled:opacity-60"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {a.customUrl ? "Trocar sua foto" : "Enviar sua foto"}
          </button>

          <label className="flex items-center justify-between text-sm text-white/80">
            Automático pela hora
            <input
              type="checkbox"
              checked={a.auto}
              onChange={(e) => setAppearance({ auto: e.target.checked })}
              className="h-4 w-4 accent-white"
            />
          </label>

          <Slider label="Escurecer a foto" value={a.dim} max={80} unit="%" onChange={(v) => setAppearance({ dim: v })} />
          <Slider label="Desfoque da foto" value={a.blur} max={20} unit="px" onChange={(v) => setAppearance({ blur: v })} />
        </div>
      ) : (
        <div className="grid grid-cols-6 gap-2 @lg:grid-cols-12">
          {SOLID_COLORS.map((c) => {
            const on = a.color.toLowerCase() === c.hex.toLowerCase();
            return (
              <button
                key={c.hex}
                type="button"
                title={c.label}
                aria-label={c.label}
                aria-pressed={on}
                onClick={() => setAppearance({ color: c.hex })}
                className={cn(
                  "flex aspect-square items-center justify-center rounded-full ring-2 transition",
                  on ? "ring-white" : "ring-white/15 hover:ring-white/40"
                )}
                style={{ background: c.hex }}
              >
                {on && <Check className="h-4 w-4 text-white" />}
              </button>
            );
          })}
          <label
            title="Outra cor"
            className="relative flex aspect-square cursor-pointer items-center justify-center rounded-full ring-2 ring-white/15 hover:ring-white/40"
            style={{ background: "conic-gradient(#f43f5e, #f59e0b, #22c55e, #3b82f6, #a855f7, #f43f5e)" }}
          >
            <input
              type="color"
              value={a.color}
              onChange={(e) => setAppearance({ color: e.target.value })}
              className="absolute inset-0 cursor-pointer opacity-0"
              aria-label="Outra cor"
            />
          </label>
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) await uploadPhoto(f);
        }}
      />
    </div>
  );
}
