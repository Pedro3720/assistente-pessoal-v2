"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Pencil } from "lucide-react";
import { GLASS_FIELD } from "@/components/immersive";
import { cn } from "@/lib/utils";
import { EntityIcon } from "./entity-icon";

export type SelectOption = {
  value: string;
  label: string;
  /** valor da coluna `icon`: nome de ícone, "bank:<slug>" ou emoji legado */
  icon?: string;
  color?: string;
};

/**
 * Seletor com painel próprio (via portal, como o modal do projeto), no lugar
 * do <select> nativo: mostra ícone e cor de cada opção e aceita um rodapé
 * (usado para "Nova categoria") e edição por item.
 */
export function SelectMenu({
  value,
  options,
  onChange,
  placeholder = "Selecionar",
  disabled = false,
  className = "",
  footer,
  onEditOption,
  autoOpen = false,
  onClose,
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  footer?: React.ReactNode;
  onEditOption?: (opt: SelectOption) => void;
  /** abre o painel assim que monta; usado por quem troca um rótulo por um seletor no lugar */
  autoOpen?: boolean;
  /** dispara quando o painel fecha sem o usuário escolher uma opção (Escape, clique fora ou o próprio botão) */
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(autoOpen);
  const [mounted, setMounted] = useState(false);
  const [busca, setBusca] = useState("");
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  // a busca só existe em lista longa; zera ao fechar para não guardar filtro
  const comBusca = options.length > 8;
  useEffect(() => {
    if (!open) setBusca("");
  }, [open]);
  const visiveis =
    comBusca && busca.trim()
      ? options.filter((o) => o.label.toLowerCase().includes(busca.trim().toLowerCase()))
      : options;

  // posiciona o painel sob o botão; se não couber embaixo, abre para cima
  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const espacoAbaixo = window.innerHeight - r.bottom;
    const altura = Math.min(320, options.length * 40 + (footer ? 56 : 0) + 16);
    const largura = Math.max(r.width, 220);
    setPos({
      top: espacoAbaixo < altura + 8 ? Math.max(8, r.top - altura - 6) : r.bottom + 6,
      left: Math.max(8, Math.min(r.left, window.innerWidth - largura - 8)),
      width: largura,
    });
  }, [open, options.length, footer]);

  // fecha "sem escolha" (Escape ou clique fora): distinto do fechamento que
  // acontece ao clicar numa opção (esse já tem seu próprio setOpen(false) no
  // onClick da opção, sem passar por aqui), por isso só este caminho avisa
  // onClose, que quem chama usa para voltar ao estado anterior à edição.
  const closeSemEscolha = () => {
    setOpen(false);
    onClose?.();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeSemEscolha();
    };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !btnRef.current?.contains(t)) closeSemEscolha();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const selected = options.find((o) => o.value === value);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={() => (open ? closeSemEscolha() : setOpen(true))}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(GLASS_FIELD, "flex items-center justify-between gap-2 text-left disabled:opacity-50", className)}
      >
        {selected?.color && (
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: selected.color }} />
        )}
        {selected?.icon && (
          <EntityIcon value={selected.icon} className="h-4 w-4 rounded-full" size={14} />
        )}
        <span className={`min-w-0 flex-1 truncate text-left ${selected ? "" : "text-white/60"}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className="h-3 w-3 shrink-0 text-white/60" />
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            ref={panelRef}
            role="listbox"
            // marca de portal que useOutsideClick respeita: sem ela, o
            // mousedown numa opção conta como clique fora para quem envolve
            // este seletor (a carteira de cartões), que fecha e desmonta o
            // painel antes de o onClick da opção disparar.
            data-portal-root
            style={{ top: pos.top, left: pos.left, width: pos.width }}
            className={cn("imm-glass-strong fixed z-[110] max-h-80 overflow-y-auto rounded-2xl border border-white/15 p-1 text-white shadow-2xl", "bg-[rgb(12_16_26/0.97)]")}
          >
            {comBusca && (
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                autoFocus
                placeholder="Buscar..."
                className={cn(GLASS_FIELD, "mb-1 py-1.5 text-xs")}
              />
            )}
            {visiveis.length === 0 && (
              <p className="px-2 py-3 text-center text-xs text-white/60">Nada encontrado.</p>
            )}
            {visiveis.map((o) => (
              <div key={o.value} className="group flex items-center gap-1">
                <button
                  type="button"
                  role="option"
                  aria-selected={o.value === value}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left text-xs hover:bg-white/10"
                >
                  {o.color && (
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: o.color }} />
                  )}
                  {o.icon && <EntityIcon value={o.icon} className="h-4 w-4 rounded-full" size={14} />}
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {o.value === value && <Check className="h-3.5 w-3.5 shrink-0 text-white" />}
                </button>
                {onEditOption && o.value !== "" && (
                  <button
                    type="button"
                    onClick={() => onEditOption(o)}
                    aria-label={`Editar ${o.label}`}
                    className="shrink-0 rounded p-1.5 text-white/60 opacity-0 transition-opacity hover:bg-white/10 hover:text-white group-hover:opacity-100"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
            {footer && <div className="mt-1 border-t border-white/10 pt-1">{footer}</div>}
          </div>,
          document.body
        )}
    </>
  );
}
