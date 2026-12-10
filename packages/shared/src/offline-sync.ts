import { OFFLINE_CAP_MS, OFFLINE_PCT_DEFAULT } from "./game.js";

/** Офлайн только если игрок не кликал столько миллисекунд (сердцебиение sync не считается кликом). */
export const OFFLINE_IDLE_MS = 60_000;

export function offlinePctActive(hasOfflineFull: boolean): number {
  return hasOfflineFull ? 1 : OFFLINE_PCT_DEFAULT;
}

/**
 * Секунды пассивного дохода на одном POST /game/sync без автоклика.
 * Δt от last_sync_at (как в CONCEPT), плюс порог простоя по last_active (клики).
 */
export function offlineSyncSeconds(input: {
  nowMs: number;
  lastSyncMs: number;
  lastActiveMs: number | null;
  offlineCapMs?: number;
  offlineIdleMs?: number;
}): number {
  const capMs = input.offlineCapMs ?? OFFLINE_CAP_MS;
  const idleGate = input.offlineIdleMs ?? OFFLINE_IDLE_MS;
  const lastSync = input.lastSyncMs;
  const lastActive = input.lastActiveMs ?? lastSync;
  const idleMs = Math.max(0, input.nowMs - lastActive);
  if (idleMs < idleGate) return 0;
  const deltaMs = Math.max(0, input.nowMs - lastSync);
  if (deltaMs <= 1000 || lastSync >= input.nowMs) return 0;
  return Math.floor(Math.min(deltaMs, capMs) / 1000);
}