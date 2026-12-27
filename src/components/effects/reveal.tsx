"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { prefersReducedMotion } from "@/hooks/use-reduced-motion";

/**
 * Anima a entrada de um bloco quando ele entra na viewport.
 *
 * Usa IntersectionObserver (root: null) em vez de ScrollTrigger: o
 * ScrollTrigger observa por padrão o scroll da `window`, mas no desktop
 * quem rola é o painel interno do AppFrame (md:overflow-y-auto), não a
 * window. IntersectionObserver com root: null compara sempre com a
 * viewport e respeita o recorte de qualquer ancestral com overflow, então
 * funciona tanto no desktop (scroll dentro do painel) quanto no mobile
 * (scroll da página).
 */
export function Reveal({
  children,
  className,
  y = 22,
  delay = 0,
  stagger = false,
}: {
  children: ReactNode;
  className?: string;
  y?: number;
  delay?: number;
  stagger?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (prefersReducedMotion()) return;
    const targets = (stagger ? Array.from(node.children) : [node]) as HTMLElement[];
    const show = () => targets.forEach((t) => { t.style.opacity = ""; });
    targets.forEach((t) => { t.style.opacity = "0"; });

    const running: Animation[] = [];
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        observer.disconnect();
        show();
        // O `transform` vive só durante a animação. Se ficasse no elemento (mesmo zerado), quebraria a medida de posição
        // do `motion` (layoutId), como já aconteceu com o leque de cartões.
        targets.forEach((t, i) =>
          running.push(
            t.animate([{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: "none" }], {
              duration: 850,
              delay: (delay + (stagger ? i * 0.09 : 0)) * 1000,
              easing: "cubic-bezier(0.165, 0.84, 0.44, 1)",
              fill: "backwards",
            })
          )
        );
      },
      // dispara quando o bloco entra nos 88% de cima da tela, uma vez só
      { root: null, threshold: 0, rootMargin: "0px 0px -12% 0px" }
    );
    observer.observe(node);

    return () => {
      observer.disconnect();
      running.forEach((a) => a.cancel());
      show();
    };
  }, [y, delay, stagger]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
