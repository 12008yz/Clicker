import type { MeResponse } from "@tapforge/shared";
import { getTelegramWebApp } from "../telegram";

/** Аватар с API или из initDataUnsafe (если БД ещё без photo_url). */
export function resolveMyPhotoUrl(me: MeResponse): string | null {
  const fromApi = me.user.photoUrl?.trim();
  if (fromApi) return fromApi;
  const fromTg = getTelegramWebApp()?.initDataUnsafe?.user?.photo_url?.trim();
  return fromTg || null;
}