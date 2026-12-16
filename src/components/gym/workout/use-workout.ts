"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GYM_CHANGE_EVENT, loadActive, saveActive } from "@/lib/gym/storage";
import type { ActiveWorkout } from "@/types/gym";

/** Treino ativo do aparelho: lê do localStorage e grava a cada mudança. */
export function useActiveWorkout(userId: string) {
  const [workout, setWorkout] = useState<ActiveWorkout | null | undefined>(undefined); // undefined = ainda lendo
  const ref = useRef<ActiveWorkout | null>(null);

  useEffect(() => {
    const w = loadActive(userId);
    ref.current = w;
    setWorkout(w);
    // outra aba mexeu no treino
    const onStorage = (e: StorageEvent) => {
      if (e.key && e.key.startsWith("zenite-gym-active:")) {
        const next = loadActive(userId);
        ref.current = next;
        setWorkout(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [userId]);

  const update = useCallback((fn: (w: ActiveWorkout) => ActiveWorkout) => {
    const cur = ref.current;
    if (!cur) return;
    const next = fn(cur);
    if (next === cur) return;
    ref.current = next;
    setWorkout(next);
    saveActive(next);
  }, []);

  const replace = useCallback((w: ActiveWorkout | null) => {
    ref.current = w;
    setWorkout(w);
    if (w) saveActive(w);
  }, []);

  return { workout, update, replace, current: ref };
}

/** Relógio que bate a cada segundo (para a duração e o descanso). */
export function useNow(active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

/** Lê o treino ativo só para exibir (faixa flutuante), acompanhando mudanças desta e de outras abas. */
export function useActiveWorkoutSnapshot(userId: string): ActiveWorkout | null {
  const [w, setW] = useState<ActiveWorkout | null>(null);
  useEffect(() => {
    const read = () => setW(loadActive(userId));
    read();
    window.addEventListener(GYM_CHANGE_EVENT, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(GYM_CHANGE_EVENT, read);
      window.removeEventListener("storage", read);
    };
  }, [userId]);
  return w;
}

/** Mantém a tela acesa enquanto montado (renova ao voltar para a aba). */
export function useWakeLock() {
  useEffect(() => {
    type Sentinel = { release: () => Promise<void> };
    let lock: Sentinel | null = null;
    let cancelled = false;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<Sentinel> } };
    async function request() {
      if (!nav.wakeLock || document.visibilityState !== "visible") return;
      try {
        const l = await nav.wakeLock.request("screen");
        if (cancelled) l.release().catch(() => {});
        else lock = l;
      } catch {
        /* sem permissão ou sem suporte: segue sem */
      }
    }
    const onVisible = () => {
      if (document.visibilityState === "visible") request();
    };
    request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => {});
    };
  }, []);
}

/** Bipe curto pelo Web Audio. `unlock()` precisa ser chamado num toque (regra dos navegadores). */
export function useBeep() {
  const ctx = useRef<AudioContext | null>(null);
  const unlock = useCallback(() => {
    try {
      if (!ctx.current) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        ctx.current = new AC();
      }
      if (ctx.current.state === "suspended") ctx.current.resume().catch(() => {});
    } catch {
      /* sem áudio */
    }
  }, []);
  const beep = useCallback(() => {
    const ac = ctx.current;
    if (ac) {
      try {
        // dois toques curtos
        [0, 0.25].forEach((t) => {
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.frequency.value = 880;
          gain.gain.setValueAtTime(0.0001, ac.currentTime + t);
          gain.gain.exponentialRampToValueAtTime(0.4, ac.currentTime + t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + 0.18);
          osc.connect(gain).connect(ac.destination);
          osc.start(ac.currentTime + t);
          osc.stop(ac.currentTime + t + 0.2);
        });
      } catch {
        /* ignora */
      }
    }
    try {
      navigator.vibrate?.([200, 100, 200]);
    } catch {
      /* ignora */
    }
  }, []);
  return { unlock, beep };
}
