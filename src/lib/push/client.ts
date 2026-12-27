"use client";

import { savePushSubscription, deletePushSubscription } from "@/lib/actions/notifications";

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function urlBase64ToUint8Array(base64String: string): BufferSource {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

/** Já existe uma inscrição de push ativa neste navegador? */
export async function hasPushSubscription(): Promise<boolean> {
  if (!pushSupported()) return false;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return Boolean(sub);
}

/** Pede permissão, registra o SW, inscreve e salva. Retorna a permissão resultante. */
export async function subscribeToPush(): Promise<NotificationPermission> {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm;
  const reg = await navigator.serviceWorker.register("/sw.js");
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY as string),
  });
  await savePushSubscription(sub.toJSON());
  remember();
  return perm;
}

/** De qual conta são os avisos deste aparelho. Fica depois de sair, para religar quando a mesma conta voltar. */
const OWNER_KEY = "zenite:avisos-conta";

function remember(userId = document.querySelector("[data-conta]")?.getAttribute("data-conta") ?? "") {
  try {
    if (userId) localStorage.setItem(OWNER_KEY, userId);
  } catch {
    /* sem armazenamento: só não religa sozinho */
  }
}

/** Saiu da conta: o aparelho para de receber. O servidor apaga a inscrição quando o envio seguinte falhar. */
export async function stopPushHere(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await (await reg?.pushManager?.getSubscription())?.unsubscribe();
  } catch {
    /* sem push neste navegador */
  }
}

/** Ao abrir o app: se os avisos do aparelho são de outra conta, param; se são desta e pararam ao sair, voltam. */
export async function keepPush(userId: string): Promise<void> {
  try {
    if (!pushSupported() || Notification.permission !== "granted") return;
    const owner = localStorage.getItem(OWNER_KEY);
    const active = await hasPushSubscription();
    if (active && !owner) remember(userId);
    else if (active && owner !== userId) await stopPushHere();
    else if (!active && owner === userId) await subscribeToPush();
  } catch {
    /* fica como está; o botão do Perfil continua valendo */
  }
}

export async function unsubscribeFromPush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await deletePushSubscription(sub.endpoint);
    await sub.unsubscribe();
  }
  try {
    localStorage.removeItem(OWNER_KEY);
  } catch {
    /* nada guardado */
  }
}
