"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useSheetLayer } from "@/components/immersive";
import { cn } from "@/lib/utils";

export const FLOATING_PANEL =
  "rounded-2xl border border-white/15 bg-[rgb(12_16_26/0.97)] p-1 text-white shadow-2xl backdrop-blur-xl";

type Pos = { top?: number; bottom?: number; left: number; width: number };

/**
 * Painel flutuante dos seletores (data, hora, SelectMenu, IconPicker). Abre sob o campo (ou acima,
 * se não couber), acompanha rolagem e redimensionamento e fecha com Esc ou clique fora.
 * No PC vai em portal no body (fixed); na gaveta do celular vai na camada da gaveta (absolute),
 * senão o vaul deixa o painel sem toque.
 */
export function FloatingPanel({
  open,
  anchorRef,
  onClose,
  height,
  width,
  role = "dialog",
  label,
  className,
  panelRef,
  children,
}: {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  /** Esc ou clique fora */
  onClose: () => void;
  /** altura máxima do painel; também decide se abre para cima */
  height: number;
  /** padrão: largura do campo, no mínimo 220; "anchor": exatamente a do campo */
  width?: number | "anchor";
  role?: string;
  label?: string;
  className?: string;
  panelRef?: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const layer = useSheetLayer();
  const ownRef = useRef<HTMLDivElement>(null);
  const ref = panelRef ?? ownRef;
  const [pos, setPos] = useState<Pos | null>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const a = anchorRef.current;
      if (!a) return;
      const r = a.getBoundingClientRect();
      const w = width === "anchor" ? r.width : (width ?? Math.max(r.width, 220));
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const left = Math.max(8, Math.min(r.left, vw - w - 8));
      const up = vh - r.bottom < height + 8 && r.top > vh - r.bottom;
      // na gaveta o painel é absolute dentro da camada: desconta o retângulo dela
      const o = layer?.getBoundingClientRect() ?? { top: 0, left: 0, bottom: vh };
      setPos(
        up
          ? { bottom: o.bottom - r.top + 6, left: left - o.left, width: w }
          : { top: r.bottom + 6 - o.top, left: left - o.left, width: w }
      );
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, anchorRef, width, height, layer]);

  useEffect(() => {
    if (!open) return;
    // captura na window: roda antes do Esc do GlassSheet (document) e do Radix, e para ali
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      closeRef.current();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchorRef.current?.contains(t)) return;
      closeRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [open, anchorRef, ref]);

  if (!open || !pos || typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={ref}
      role={role}
      aria-label={label}
      // data-portal-root: o useOutsideClick (carteira de cartões) e o GlassSheet não contam como clique fora
      data-portal-root
      // a gaveta do vaul não arrasta quando o gesto começa aqui (rolar a lista)
      data-vaul-no-drag
      style={{ top: pos.top, bottom: pos.bottom, left: pos.left, width: pos.width, maxHeight: height }}
      className={cn(layer ? "pointer-events-auto absolute" : "fixed z-[110]", FLOATING_PANEL, className)}
    >
      {children}
    </div>,
    layer ?? document.body
  );
}
