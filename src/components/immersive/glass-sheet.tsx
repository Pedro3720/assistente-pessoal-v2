"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Drawer } from "vaul";
import { fade, fadeScale } from "@/lib/motion";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { useDrawerClose } from "@/hooks/use-drawer-close";
import { draftKey, dropDraft } from "@/lib/drafts";
import { cn } from "@/lib/utils";
import { isEditableTarget } from "@/lib/keyboard";
import { HERO_GLASS, HERO_SOLID } from "./hero-action";
import { isConfirmOpen } from "./confirm-dialog";

type Props = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg" | "xl";
  /** "light": sem desfoque e mais leve, para ver a prévia ao vivo atrás (painel Fundo). */
  backdrop?: "default" | "light";
};

const SheetCloseContext = createContext<(() => void) | null>(null);

const SheetLayerContext = createContext<HTMLElement | null>(null);

/**
 * Camada para painéis flutuantes (seletores) dentro da gaveta do celular. A gaveta (vaul, base
 * Radix Dialog) deixa o body com pointer-events: none e prende foco e rolagem nela: um painel em
 * portal no body fica sem toque. Dentro da gaveta devolve a camada; fora dela, null (usa o body).
 */
export function useSheetLayer(): HTMLElement | null {
  return useContext(SheetLayerContext);
}

/** Fecha a janela de vidro com a animação de saída (mesmo caminho do X). Fora de uma GlassSheet, não faz nada. */
export function useSheetClose(): () => void {
  return useContext(SheetCloseContext) ?? (() => {});
}

const OVERLAY = { default: "bg-black/50 backdrop-blur-sm", light: "bg-black/20" };
const CLOSE =
  "grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white";

/**
 * Janela de vidro das áreas (Onda 24). PC: cartão centralizado. Celular: folha de baixo (vaul).
 * O pai renderiza condicionalmente e passa onClose, como no Modal antigo. Fechamentos do usuário
 * (X, Esc, clique fora, arrastar) tocam a saída antes de avisar o pai.
 */
export function GlassSheet(props: Props) {
  const isMobile = useIsMobile();
  if (isMobile === null) return null;
  return isMobile ? <MobileSheet {...props} /> : <DesktopSheet {...props} />;
}

function Header({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 px-6 pb-4 pt-5">
      <h2 id={id} className="min-w-0 break-words font-display text-lg font-bold tracking-tight text-white">
        {title}
      </h2>
      <button type="button" onClick={onClose} aria-label="Fechar" className={CLOSE}>
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function DesktopSheet({ title, onClose, children, footer, size = "md", backdrop = "default" }: Props) {
  const [open, setOpen] = useState(true);
  const reduce = useReducedMotion();
  const id = useId();
  const close = () => (reduce ? onClose() : setOpen(false));
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isConfirmOpen()) closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, []);

  return createPortal(
    <SheetCloseContext.Provider value={close}>
    <AnimatePresence initial={!reduce} onExitComplete={onClose}>
      {open && (
        <motion.div
          variants={fade}
          initial="hidden"
          animate="visible"
          exit="exit"
          className={cn("fixed inset-0 z-[100] flex items-center justify-center p-4", OVERLAY[backdrop])}
          data-portal-root
          onClick={close}
        >
          <motion.div
            variants={fadeScale}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog"
            aria-modal="true"
            aria-labelledby={id}
            className={cn(
              "imm-glass-strong flex max-h-[90vh] w-full flex-col overflow-hidden rounded-3xl text-white shadow-2xl",
              size === "xl" ? "max-w-3xl" : size === "lg" ? "max-w-lg" : "max-w-md"
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <Header id={id} title={title} onClose={close} />
            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
            {footer && <div className="border-t border-white/10 px-6 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </SheetCloseContext.Provider>,
    document.body
  );
}

function guardConfirm(e: Event) {
  const t = (e as CustomEvent<{ originalEvent?: Event }>).detail?.originalEvent?.target ?? e.target;
  if (isConfirmOpen() || (t instanceof Element && t.closest("[data-zenite-confirm]"))) e.preventDefault();
}

function MobileSheet({ title, onClose, children, footer, backdrop = "default" }: Props) {
  const [open, setOpen] = useState(true);
  const close = useDrawerClose(setOpen, onClose);
  const [layer, setLayer] = useState<HTMLDivElement | null>(null);
  // Onda 39: ao focar um campo, espera o teclado mudar a área visível (ou 300 ms) e rola o campo para a vista.
  const revealField = (e: FocusEvent<HTMLDivElement>) => {
    const field = e.target as HTMLElement;
    if (!isEditableTarget(field)) return;
    const vv = window.visualViewport;
    let done = false;
    const reveal = () => {
      if (done) return;
      done = true;
      vv?.removeEventListener("resize", reveal);
      requestAnimationFrame(() => field.scrollIntoView({ block: "nearest" }));
    };
    vv?.addEventListener("resize", reveal);
    setTimeout(reveal, 300);
  };
  return (
    <SheetCloseContext.Provider value={close}>
    <SheetLayerContext.Provider value={layer}>
    <Drawer.Root
      open={open}
      // Onda 39: a subida automática da Vaul somava com o empurrão do iPhone e jogava a gaveta para
      // fora da tela. A posição agora vem do KeyboardWatcher (--kb, --vvh).
      repositionInputs={false}
      onOpenChange={setOpen}
      onAnimationEnd={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <Drawer.Portal>
        <Drawer.Overlay className={cn("fixed inset-0 z-[100]", OVERLAY[backdrop])} />
        <Drawer.Content
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => {
            if (isConfirmOpen()) e.preventDefault();
          }}
          onPointerDownOutside={guardConfirm}
          onInteractOutside={guardConfirm}
          className="imm-glass-strong fixed inset-x-0 bottom-0 z-[100] flex flex-col rounded-t-3xl text-white shadow-2xl outline-none"
          style={{
            // Onda 39: senta em cima do teclado e cabe no espaço que sobra (KeyboardWatcher).
            // Sem transition aqui: um transition inline apagaria o da Vaul (transform da entrada).
            bottom: "var(--kb, 0px)",
            maxHeight: "min(92dvh, calc(var(--vvh, 100dvh) - env(safe-area-inset-top) - 0.5rem))",
          }}
        >
          <div className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-white/30" />
          <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-3">
            <Drawer.Title className="min-w-0 break-words font-display text-lg font-bold tracking-tight text-white">{title}</Drawer.Title>
            <button type="button" onClick={close} aria-label="Fechar" className={CLOSE}>
              <X className="h-4 w-4" />
            </button>
          </div>
          <div
            data-keyboard-pad={footer ? undefined : ""}
            onFocus={revealField}
            className={cn(
              "min-h-0 flex-1 overflow-y-auto px-5",
              footer ? "pb-5" : "pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"
            )}
          >
            {children}
          </div>
          {footer && (
            <div data-keyboard-pad="" className="border-t border-white/10 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">{footer}</div>
          )}
          <div ref={setLayer} className="pointer-events-none absolute inset-0 z-10" />
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
    </SheetLayerContext.Provider>
    </SheetCloseContext.Provider>
  );
}

type FooterAction = { label: string; icon?: LucideIcon };

/** Rodapé padrão das janelas: perigo à esquerda (opcional), secundária em vidro e a principal branca. Sem onClick, a secundária fecha com animação. */
export function SheetFooter({
  primary,
  secondary,
  danger,
}: {
  primary: FooterAction & { onClick?: () => void; type?: "button" | "submit"; form?: string; disabled?: boolean };
  /** `draft`: nome do rascunho que o Cancelar joga fora (fechar arrastando o painel guarda). */
  secondary?: FooterAction & { onClick?: () => void; draft?: string };
  danger?: FooterAction & { onClick: () => void };
}) {
  const closeSheet = useSheetClose();
  const PrimaryIcon = primary.icon;
  const SecondaryIcon = secondary?.icon;
  const DangerIcon = danger?.icon;
  return (
    <div className="flex items-center gap-2">
      {danger && (
        <button
          type="button"
          onClick={danger.onClick}
          className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/10"
        >
          {DangerIcon && <DangerIcon className="h-4 w-4" />}
          {danger.label}
        </button>
      )}
      <div className="ml-auto flex flex-1 items-center justify-end gap-2 md:flex-none">
        {secondary && (
          <button
            type="button"
            onClick={secondary.onClick ?? (() => { if (secondary.draft) dropDraft(draftKey(secondary.draft)); closeSheet(); })}
            className={cn(HERO_GLASS, "flex-1 justify-center gap-1.5 md:flex-none")}
          >
            {SecondaryIcon && <SecondaryIcon className="h-4 w-4" />}
            {secondary.label}
          </button>
        )}
        <button
          type={primary.type ?? "button"}
          form={primary.form}
          onClick={primary.onClick}
          disabled={primary.disabled}
          className={cn(HERO_SOLID, "flex-1 justify-center gap-1.5 md:flex-none")}
        >
          {PrimaryIcon && <PrimaryIcon className="h-4 w-4" />}
          {primary.label}
        </button>
      </div>
    </div>
  );
}
