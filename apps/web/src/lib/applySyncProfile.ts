import type { MeResponse, SyncResponse } from "@tapforge/shared";

export function applySyncToMe(prev: MeResponse, sync: SyncResponse): MeResponse {
  return {
    ...prev,
    profile: { ...prev.profile, ...sync.profile },
    // Пустой массив валиден: все бусты истекли — не оставляем старые.
    boosts: sync.boosts !== undefined ? sync.boosts : prev.boosts,
  };
}