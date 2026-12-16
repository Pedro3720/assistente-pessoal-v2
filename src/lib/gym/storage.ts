import type { ActiveWorkout, WorkoutPayload } from "@/types/gym";

/** Evento disparado na própria aba quando o treino ativo muda (o `storage` só avisa as outras abas). */
export const GYM_CHANGE_EVENT = "zenite-gym-change";

const activeKey = (userId: string) => `zenite-gym-active:${userId}`;
const pendingKey = (userId: string) => `zenite-gym-pending:${userId}`;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* armazenamento cheio ou bloqueado: o treino segue só na memória */
  }
  window.dispatchEvent(new Event(GYM_CHANGE_EVENT));
}

export function loadActive(userId: string): ActiveWorkout | null {
  const w = read<ActiveWorkout>(activeKey(userId));
  return w && w.v === 1 && w.user_id === userId ? w : null;
}

export function saveActive(w: ActiveWorkout) {
  write(activeKey(w.user_id), w);
}

export function clearActive(userId: string) {
  write(activeKey(userId), null);
}

export interface PendingWorkout {
  payload: WorkoutPayload;
  /** dados para a tela final quando o envio acontecer depois */
  queuedAt: string;
}

export function loadPending(userId: string): PendingWorkout[] {
  return read<PendingWorkout[]>(pendingKey(userId)) ?? [];
}

export function pushPending(userId: string, payload: WorkoutPayload) {
  const list = loadPending(userId).filter((p) => p.payload.client_id !== payload.client_id);
  write(pendingKey(userId), [...list, { payload, queuedAt: new Date().toISOString() }]);
}

export function removePending(userId: string, clientId: string) {
  const list = loadPending(userId).filter((p) => p.payload.client_id !== clientId);
  write(pendingKey(userId), list.length ? list : null);
}
