"use client";

import Image from "next/image";
import { useState } from "react";
import { presetSrc, resolveBackground } from "@/lib/appearance/resolve";
import { useAppearance } from "./appearance-provider";

/**
 * Fundo fixo atrás do app. Fica dentro do <div relative z-10> do layout raiz,
 * então -z-10 o põe atrás do conteúdo. Cor de base #0B0F17 enquanto a foto carrega.
 * O desfoque é um filter aplicado uma vez aqui; nada é recalculado na rolagem.
 */
export function BackgroundLayer({ hour }: { hour: number }) {
  const { appearance: a } = useAppearance();
  const bg = resolveBackground(a, hour);
  const [broken, setBroken] = useState<string | null>(null);
  const d = a.dim / 100;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0B0F17]">
      {bg.kind === "color" ? (
        <div className="absolute inset-0" style={{ background: bg.css }} />
      ) : (
        <>
          <Image
            key={bg.src}
            src={broken === bg.src ? presetSrc("lago") : bg.src}
            alt=""
            fill
            priority
            sizes="100vw"
            quality={80}
            onError={() => setBroken(bg.src)}
            className="object-cover motion-safe:transition-opacity"
            style={a.blur > 0 ? { filter: `blur(${a.blur}px)`, transform: "scale(1.06)" } : undefined}
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, rgb(0 0 0 / ${d + 0.12}), rgb(0 0 0 / ${d}) 35%, rgb(0 0 0 / ${d + 0.2}))`,
            }}
          />
        </>
      )}
    </div>
  );
}
