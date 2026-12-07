type SafeAreaInset = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

type TelegramWebApp = {
  ready: () => void;
  expand: () => void;
  initData: string;
  platform?: string;
  initDataUnsafe?: {
    user?: { id?: number; photo_url?: string };
  };
  safeAreaInset?: SafeAreaInset;
  contentSafeAreaInset?: SafeAreaInset;
  onEvent?: (event: string, handler: () => void) => void;
  offEvent?: (event: string, handler: () => void) => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
};

const ZERO_INSET: SafeAreaInset = { top: 0, bottom: 0, left: 0, right: 0 };

function isDesktopTelegramPlatform(platform: string | undefined): boolean {
  const p = (platform ?? "").toLowerCase();
  return (
    p === "tdesktop" ||
    p === "macos" ||
    p === "unigram" ||
    p === "web" ||
    p === "weba"
  );
}

function fallbackTelegramHeaderPx(platform: string | undefined): number {
  const p = (platform ?? "").toLowerCase();
  if (p === "ios" || p === "android") return 56;
  if (isDesktopTelegramPlatform(p)) return 0;
  /* неизвестный клиент — как раньше, чуть ниже шапку Telegram */
  return 48;
}

function legacyHeaderExtraPx(
  platform: string | undefined,
  contentTop: number,
  resolvedTop: number,
): number {
  if (contentTop > 0) return 0;
  if (isDesktopTelegramPlatform(platform)) return 0;
  const p = (platform ?? "").toLowerCase();
  if (p === "ios" || p === "android") {
    return resolvedTop <= 0 ? 12 : 0;
  }
  return 0;
}

function syncAppSafeAreaVars(tg: TelegramWebApp): void {
  const root = document.documentElement;
  const content = tg.contentSafeAreaInset ?? ZERO_INSET;
  const device = tg.safeAreaInset ?? ZERO_INSET;

  let top = content.top;
  if (top <= 0 && isTelegramMiniApp()) {
    top = Math.max(device.top, fallbackTelegramHeaderPx(tg.platform));
  }

  const bottom = Math.max(content.bottom, device.bottom);
  const left = Math.max(content.left, device.left);
  const right = Math.max(content.right, device.right);
  const headerExtra = legacyHeaderExtraPx(tg.platform, content.top, top);

  root.style.setProperty("--app-safe-top", `${top}px`);
  root.style.setProperty("--app-safe-bottom", `${bottom}px`);
  root.style.setProperty("--app-safe-left", `${left}px`);
  root.style.setProperty("--app-safe-right", `${right}px`);
  root.style.setProperty("--app-header-extra", `${headerExtra}px`);
}

/** Отступы под шапку Telegram и вырезы экрана (в т.ч. после refresh Mini App). */
export function initTelegramChrome(): void {
  const tg = getTelegramWebApp();
  if (!tg) return;

  const apply = () => syncAppSafeAreaVars(tg);
  apply();
  window.requestAnimationFrame(() => {
    apply();
    window.requestAnimationFrame(apply);
  });
  window.setTimeout(apply, 150);

  tg.onEvent?.("contentSafeAreaChanged", apply);
  tg.onEvent?.("safeAreaChanged", apply);
  tg.onEvent?.("viewportChanged", apply);

  try {
    tg.setHeaderColor?.("#0d1424");
    tg.setBackgroundColor?.("#0d1424");
  } catch {
    /* ignore outside supported clients */
  }
}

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