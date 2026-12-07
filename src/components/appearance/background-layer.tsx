"use client";

import Image from "next/image";
import { useState } from "react";
import { presetSrc, resolveBackground } from "@/lib/appearance/resolve";
import { useAppearance } from "./appearance-provider";

/**
 * Fundo fixo atrás do app. Fica dentro do <div relative z-10> do layout raiz,
 * então -z-10 o põe atrás do conteúdo. Cor de base #0B0F17 enquanto a foto carrega.
 * O desfoque é um filter aplicado uma vez aqui; nada é recalculado na rolagem.
 *
 * Troca de foto: a imagem anterior fica por baixo e a nova entra com fade quando
 * termina de carregar, para não piscar o fundo escuro entre uma e outra.
 */
export function BackgroundLayer() {
  const { appearance: a } = useAppearance();
  const bg = resolveBackground(a);
  const [broken, setBroken] = useState<string | null>(null);
  const wanted = bg.kind === "image" ? (broken === bg.src ? presetSrc("lago") : bg.src) : null;

  // top = foto atual; ready = última já carregada; under = a que fica por baixo no fade
  const [top, setTop] = useState<string | null>(wanted);
  const [ready, setReady] = useState<string | null>(wanted);
  const [under, setUnder] = useState<string | null>(null);
  if (wanted && wanted !== top) {
    setUnder(ready);
    setTop(wanted);
  }

  const d = a.dim / 100;
  const imgStyle = a.blur > 0 ? { filter: `blur(${a.blur}px)`, transform: "scale(1.06)" } : undefined;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0B0F17]">
      {bg.kind === "color" ? (
        <div className="absolute inset-0" style={{ background: bg.css }} />
      ) : wanted ? (
        <>
          {under && under !== wanted && (
            <Image key={`u-${under}`} src={under} alt="" fill sizes="100vw" className="object-cover" style={imgStyle} />
          )}
          <Image
            key={wanted}
            src={wanted}
            alt=""
            fill
            preload
            sizes="100vw"
            onLoad={() => setReady(wanted)}
            onError={() => setBroken(bg.src)}
            className="object-cover motion-safe:transition-opacity motion-safe:duration-500"
            style={{ ...imgStyle, opacity: ready === wanted ? 1 : 0 }}
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, rgb(0 0 0 / ${d + 0.12}), rgb(0 0 0 / ${d}) 35%, rgb(0 0 0 / ${d + 0.2}))`,
            }}
          />
        </>
      ) : null}
    </div>
  );
}
