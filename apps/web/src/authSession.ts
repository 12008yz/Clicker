import type { MeResponse } from "@tapforge/shared";
import { loginWithInitData } from "./api";
import { readTelegramInitData } from "./telegram";

export const TOKEN_KEY = "tapforge_token";
export const TELEGRAM_ID_KEY = "tapforge_telegram_id";

export function persistSession(token: string, me: MeResponse) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(TELEGRAM_ID_KEY, me.user.telegramId);
}

export function syncTelegramIdFromMe(me: MeResponse) {
  localStorage.setItem(TELEGRAM_ID_KEY, me.user.telegramId);
}

/** Вход по initData; обновляет localStorage. */
export async function loginFromTelegramInitData(): Promise<{
  token: string;
  me: MeResponse;
}> {
  const initData = await readTelegramInitData();
  if (!initData) {
    throw new Error("telegram_init_data_missing");
  }
  const auth = await loginWithInitData(initData);
  persistSession(auth.token, auth.me);
  return auth;
}

/** Настоящий Mini App: есть initData / user. Не путать с голым telegram-web-app.js в браузере. */
export function hasTelegramWebAppShell(): boolean {
  const tg = window.Telegram?.WebApp;
  if (!tg) return false;
  if ((tg.initData?.length ?? 0) > 0) return true;
  if (tg.initDataUnsafe?.user?.id) return true;
  const platform = tg.platform?.toLowerCase();
  return Boolean(platform && platform !== "unknown");
}