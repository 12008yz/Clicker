type TelegramWebApp = {
  ready: () => void;
  expand: () => void;
  initData: string;
  platform?: string;
  initDataUnsafe?: {
    user?: { id?: number; photo_url?: string };
  };
};

export function getTelegramWebApp(): TelegramWebApp | null {
  return window.Telegram?.WebApp ?? null;
}

/** Клиент открыт как Mini App (не просто браузер с сохранённым dev-токеном). */
export function isTelegramMiniApp(): boolean {
  const tg = getTelegramWebApp();
  if (!tg) return false;
  if ((tg.initData?.length ?? 0) > 0) return true;
  if (tg.initDataUnsafe?.user?.id) return true;
  const platform = tg.platform?.toLowerCase();
  if (platform && platform !== "unknown") return true;
  return false;
}

/** initData иногда приходит с небольшой задержкой после cold start. */
export async function readTelegramInitData(): Promise<string> {
  const waits = [0, 60, 120, 250, 400];
  for (const ms of waits) {
    if (ms > 0) {
      await new Promise((resolve) => setTimeout(resolve, ms));
    }
    const data = getTelegramWebApp()?.initData ?? "";
    if (data.length > 0) return data;
  }
  return getTelegramWebApp()?.initData ?? "";
}