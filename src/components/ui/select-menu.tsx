"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Pencil } from "lucide-react";
import { GLASS_FIELD } from "@/components/immersive";
import { cn } from "@/lib/utils";
import { EntityIcon } from "./entity-icon";
import { FloatingPanel } from "./floating-panel";
import { useDesktopAutofocus } from "@/hooks/use-desktop-autofocus";

export type SelectOption = {
  value: string;
  label: string;
  /** valor da coluna `icon`: nome de ícone, "bank:<slug>" ou emoji legado */
  icon?: string;
  color?: string;
};

/**
 * Seletor com painel próprio (FloatingPanel), no lugar do <select> nativo: mostra ícone e cor de
 * cada opção e aceita um rodapé (usado para "Nova categoria") e edição por item.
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
  const desktopFocus = useDesktopAutofocus();
  const [open, setOpen] = useState(autoOpen);
  const [busca, setBusca] = useState("");
  const btnRef = useRef<HTMLButtonElement>(null);

  // a busca só existe em lista longa; zera ao fechar para não guardar filtro
  const comBusca = options.length > 8;
  useEffect(() => {
    if (!open) setBusca("");
  }, [open]);
  const visiveis =
    comBusca && busca.trim()
      ? options.filter((o) => o.label.toLowerCase().includes(busca.trim().toLowerCase()))
      : options;

  // fecha "sem escolha" (Escape, clique fora ou o próprio botão): distinto do fechamento ao clicar
  // numa opção, por isso só este caminho avisa onClose (quem chama volta ao estado anterior).
  const closeSemEscolha = () => {
    setOpen(false);
    onClose?.();
  };

  const selected = options.find((o) => o.value === value);
  const altura = Math.min(320, options.length * 40 + (footer ? 56 : 0) + (comBusca ? 44 : 0) + 16);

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
        {selected?.icon && <EntityIcon value={selected.icon} className="h-4 w-4 rounded-full" size={14} />}
        <span className={`min-w-0 flex-1 truncate text-left ${selected ? "" : "text-white/60"}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className="h-3 w-3 shrink-0 text-white/60" />
      </button>

      <FloatingPanel
        open={open}
        anchorRef={btnRef}
        onClose={closeSemEscolha}
        height={altura}
        role="listbox"
        className="max-h-80 overflow-y-auto"
      >
        {comBusca && (
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            autoFocus={desktopFocus}
            placeholder="Buscar..."
            className={cn(GLASS_FIELD, "mb-1 py-1.5 text-xs")}
          />
        )}
        {visiveis.length === 0 && <p className="px-2 py-3 text-center text-xs text-white/60">Nada encontrado.</p>}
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
              {o.color && <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: o.color }} />}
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
      </FloatingPanel>
    </>
  );
}
