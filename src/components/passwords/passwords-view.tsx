"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus, Globe, Eye, EyeOff, Copy, Edit3, Trash2, ExternalLink, KeyRound, User,
  Fingerprint, ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { deletePassword, revealPassword } from "@/lib/actions/password";
import {
  biometricAvailable,
  vaultProtected,
  enableVaultProtection,
  disableVaultProtection,
} from "@/lib/passwords/biometric";
import { PasswordModal } from "./password-modal";
import { VaultLock } from "./vault-lock";
import { Reveal } from "@/components/effects/reveal";
import { BackgroundButton } from "@/components/appearance/background-button";
import { cn } from "@/lib/utils";
import {
  PageHero, HeroAction, StatStrip, StatCard, GlassCard, GlassEmpty, SearchField, ROW, useConfirm,
} from "@/components/immersive";
import type { PasswordItem } from "@/types/password";

export function PasswordsView({ passwords }: { passwords: PasswordItem[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PasswordItem | null>(null);
  const [revealed, setRevealed] = useState<Record<number, string>>({});
  const [loadingId, setLoadingId] = useState<number | null>(null);
  // Trava biométrica do cofre (Fase 3c): trava de conveniência, por dispositivo.
  const [ready, setReady] = useState(false);
  const [isProtected, setIsProtected] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);

  useEffect(() => {
    setIsProtected(vaultProtected());
    setReady(true);
    biometricAvailable().then(setBioAvailable);
  }, []);

  async function toggleProtection() {
    if (isProtected) {
      if (!(await confirm({ title: "Desativar a proteção com Face ID do cofre?", confirmLabel: "Desativar" }))) return;
      disableVaultProtection();
      setIsProtected(false);
      toast.success("Proteção desativada");
      return;
    }
    try {
      await enableVaultProtection();
      setIsProtected(true);
      setUnlocked(true);
      toast.success("Cofre protegido com Face ID");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível ativar a proteção");
    }
  }

  const locked = ready && isProtected && !unlocked;

  const withUrl = passwords.filter((p) => p.url).length;
  const noSecret = passwords.filter((p) => !p.has_secret).length;
  const n = passwords.length;
  const statusLine = n === 0 ? "Nenhuma senha salva" : n === 1 ? "1 senha salva" : `${n} senhas salvas`;

  const shown = useMemo(() => {
    if (!search.trim()) return passwords;
    const q = search.toLowerCase();
    return passwords.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.username ?? "").toLowerCase().includes(q) ||
        (p.url ?? "").toLowerCase().includes(q)
    );
  }, [passwords, search]);

  async function reveal(id: number) {
    if (revealed[id] !== undefined) {
      setRevealed((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      return;
    }
    setLoadingId(id);
    try {
      const value = await revealPassword(id);
      setRevealed((prev) => ({ ...prev, [id]: value }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao revelar");
    } finally {
      setLoadingId(null);
    }
  }

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copiado`);
    } catch {
      toast.error("Não foi possível copiar");
    }
  }

  async function copyPassword(id: number) {
    const value = revealed[id] ?? (await revealPassword(id).catch(() => ""));
    if (!value) {
      toast.error("Sem senha para copiar");
      return;
    }
    await copy(value, "Senha");
  }

  async function remove(id: number) {
    if (!(await confirm({ title: "Excluir esta senha?" }))) return;
    try {
      await deletePassword(id);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir");
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 text-white md:space-y-6">
      <Reveal>
        <PageHero
          title="Senhas"
          status={statusLine}
          actions={
            !locked && (
              <>
                {bioAvailable && (
                  <HeroAction
                    icon={isProtected ? ShieldCheck : Fingerprint}
                    onClick={toggleProtection}
                    title={isProtected ? "Proteção com Face ID ativa" : "Proteger o cofre com Face ID"}
                  >
                    {isProtected ? "Protegido" : "Proteger"}
                  </HeroAction>
                )}
                <BackgroundButton />
                <HeroAction icon={Plus} variant="solid" onClick={() => { setEditing(null); setModalOpen(true); }}>
                  Nova senha
                </HeroAction>
              </>
            )
          }
        />
      </Reveal>

      {!ready ? (
        // evita piscar a lista antes de saber se o cofre está protegido
        <div className="h-40" />
      ) : locked ? (
        <GlassCard body="none">
          <VaultLock
            onUnlock={() => setUnlocked(true)}
            onDisable={() => {
              setIsProtected(false);
              setUnlocked(true);
            }}
          />
        </GlassCard>
      ) : (
        <>
          <StatStrip cols={3}>
            <StatCard icon={KeyRound} label="Senhas salvas" value={n} />
            <StatCard icon={Globe} label="Com site" value={withUrl} />
            <StatCard icon={KeyRound} label="Sem senha guardada" value={noSecret} tone={noSecret > 0 ? "text-amber-300" : "text-white"} />
          </StatStrip>
          <SearchField value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pesquisar por título, usuário ou site..." aria-label="Pesquisar por título, usuário ou site" />

          <GlassCard body="list">
            {shown.length === 0 ? (
              <GlassEmpty lottie="/lottie/empty-passwords.lottie" text={search ? "Nenhuma senha encontrada." : "Nenhuma senha salva ainda."} />
            ) : (
              shown.map((p) => {
                const value = revealed[p.id];
                const isRevealed = value !== undefined;
                return (
                  <div key={p.id} className={cn(ROW, "items-start px-3 py-3")}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/12"><KeyRound className="h-4 w-4 text-white" /></span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <h3 className="truncate text-sm font-semibold">{p.title}</h3>

                      {p.username && (
                        <div className="flex items-center gap-2 text-xs text-white/60">
                          <User className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{p.username}</span>
                          <button onClick={() => copy(p.username!, "Usuário")} className="text-white/60 hover:text-white" title="Copiar usuário">
                            <Copy className="h-3 w-3" />
                          </button>
                        </div>
                      )}

                      <div className="flex items-center gap-2 text-xs">
                        <KeyRound className="h-3.5 w-3.5 shrink-0 text-white/60" />
                        {p.has_secret ? (
                          <>
                            <span className="num text-white">
                              {isRevealed ? (value || "(vazia)") : "••••••••••"}
                            </span>
                            <button onClick={() => reveal(p.id)} className="text-white/60 hover:text-white" title={isRevealed ? "Ocultar" : "Revelar"}>
                              {isRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                            <button onClick={() => copyPassword(p.id)} className="text-white/60 hover:text-white" title="Copiar senha">
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            {loadingId === p.id && <span className="text-[10px] text-white/60">...</span>}
                          </>
                        ) : (
                          <span className="text-white/60">sem senha</span>
                        )}
                      </div>

                      {p.url && (
                        <a
                          href={p.url.startsWith("http") ? p.url : `https://${p.url}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 text-xs text-sky-300 hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{p.url}</span>
                        </a>
                      )}

                      {p.notes && <p className="line-clamp-2 text-xs text-white/60">{p.notes}</p>}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button onClick={() => { setEditing(p); setModalOpen(true); }} className="rounded-lg p-2 text-white/60 hover:bg-white/10">
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button onClick={() => remove(p.id)} className="rounded-lg p-2 text-white/60 hover:bg-white/10">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </GlassCard>
        </>
      )}

      {modalOpen && <PasswordModal editing={editing} onClose={() => setModalOpen(false)} />}
    </div>
  );
}
