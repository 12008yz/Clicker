type SafeAreaInset = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

type TelegramWebApp = {
  ready: () => void;
  expand: () => void;
  requestFullscreen?: () => void;
  initData: string;
  platform?: string;
  isFullscreen?: boolean;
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

const COMPOSITOR_SAFE_CLASS = "compositor-safe";

/** iOS WebKit в Telegram Mini App: backdrop-filter даёт чёрные «плитки» при перерисовке. */
export function isIosWebApp(): boolean {
  const p = getTelegramWebApp()?.platform?.toLowerCase();
  if (p === "ios") return true;
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

export function applyCompositorSafeClass(): void {
  if (!isIosWebApp()) return;
  document.documentElement.classList.add(COMPOSITOR_SAFE_CLASS);
}

/** Плашка Telegram (Закрыть / меню) — только телефон; на десктопе окно уже с заголовком. */
const MOBILE_TELEGRAM_CHROME_EXTRA_PX = 45;

function isDesktopTelegramPlatform(platform: string | undefined): boolean {
  const p = (platform ?? "").toLowerCase();
  return (
    p === "tdesktop" ||
    p === "macos" ||
    p === "unigram" ||
    p === "web"
  );
}

function isMobileTelegramPlatform(platform: string | undefined): boolean {
  const p = (platform ?? "").toLowerCase();
  if (p === "ios" || p === "android" || p === "weba") return true;
  if (isDesktopTelegramPlatform(p)) return false;
  return isTelegramMiniApp();
}

function fallbackTelegramHeaderPx(platform: string | undefined): number {
  const p = (platform ?? "").toLowerCase();
  if (p === "ios" || p === "android") return 56;
  if (isDesktopTelegramPlatform(p)) return 0;
  /* неизвестный клиент — как раньше, чуть ниже шапку Telegram */
  return 48;
}

function headerChromeExtraPx(platform: string | undefined): number {
  if (!isMobileTelegramPlatform(platform)) return 0;
  return MOBILE_TELEGRAM_CHROME_EXTRA_PX;
}

/**
 * Доп. отступ под плашку «Закрыть / …» на телефоне.
 * Fullscreen: кнопки поверх WebView, safe area часто 0 — всегда +45px.
 * Fullsize: если есть contentSafeAreaInset — не дублируем.
 */
function resolveHeaderChromeExtraPx(
  tg: TelegramWebApp,
  contentTop: number,
): number {
  if (!isMobileTelegramPlatform(tg.platform)) return 0;
  if (tg.isFullscreen) return MOBILE_TELEGRAM_CHROME_EXTRA_PX;
  if (contentTop > 0) return 0;
  return headerChromeExtraPx(tg.platform);
}

function syncAppSafeAreaVars(tg: TelegramWebApp): void {
  const root = document.documentElement;
  const content = tg.contentSafeAreaInset ?? ZERO_INSET;
  const device = tg.safeAreaInset ?? ZERO_INSET;

  let top = content.top;
  if (top <= 0 && isTelegramMiniApp()) {
    if (tg.isFullscreen) {
      top = device.top;
    } else {
      top = Math.max(device.top, fallbackTelegramHeaderPx(tg.platform));
    }
  }

  const bottom = Math.max(content.bottom, device.bottom);
  const left = Math.max(content.left, device.left);
  const right = Math.max(content.right, device.right);
  const headerExtra = resolveHeaderChromeExtraPx(tg, content.top);

  root.style.setProperty("--app-safe-top", `${top}px`);
  root.style.setProperty("--app-safe-bottom", `${bottom}px`);
  root.style.setProperty("--app-safe-left", `${left}px`);
  root.style.setProperty("--app-safe-right", `${right}px`);
  root.style.setProperty("--app-header-extra", `${headerExtra}px`);
}

function tryRequestTelegramFullscreen(tg: TelegramWebApp): void {
  if (tg.isFullscreen) return;
  if (!isMobileTelegramPlatform(tg.platform)) return;
  try {
    tg.requestFullscreen?.();
  } catch {
    /* Bot API < 8.0 или клиент без fullscreen */
  }
}

/** Один bootstrap для бота, ссылки, inline-кнопки — без разных веток. */
export function bootstrapTelegramMiniApp(): void {
  applyCompositorSafeClass();

  const tg = getTelegramWebApp();
  if (!tg) return;

  try {
    tg.ready();
    tg.expand();
    tryRequestTelegramFullscreen(tg);
  } catch {
    /* ignore outside supported clients */
  }

  initTelegramChrome();
}

/** Отступы под шапку Telegram и вырезы экрана (в т.ч. после refresh Mini App). */
function initTelegramChrome(): void {
  const tg = getTelegramWebApp();
  if (!tg) return;

  tryRequestTelegramFullscreen(tg);

  const apply = () => syncAppSafeAreaVars(tg);
  apply();
  window.requestAnimationFrame(() => {
    apply();
    window.requestAnimationFrame(apply);
  });
  window.setTimeout(apply, 150);
  window.setTimeout(() => {
    tryRequestTelegramFullscreen(tg);
    apply();
  }, 400);

  tg.onEvent?.("contentSafeAreaChanged", apply);
  tg.onEvent?.("safeAreaChanged", apply);
  tg.onEvent?.("viewportChanged", apply);
  tg.onEvent?.("fullscreenChanged", apply);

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

async function readInitDataWithWaits(waitsMs: number[]): Promise<string> {
  for (const ms of waitsMs) {
    if (ms > 0) {
      await new Promise((resolve) => setTimeout(resolve, ms));
    }
    const data = getTelegramWebApp()?.initData ?? "";
    if (data.length > 0) return data;
  }
  return getTelegramWebApp()?.initData ?? "";
}

/** initData иногда приходит с задержкой (cold start, возврат из окна Stars). */
export async function readTelegramInitData(): Promise<string> {
  let data = await readInitDataWithWaits([0, 60, 120, 250, 400]);
  if (data.length > 0) return data;
  if (isTelegramMiniApp()) {
    data = await readInitDataWithWaits([700, 1200, 2000, 3000]);
    if (data.length > 0) return data;
  }
  return getTelegramWebApp()?.initData ?? "";
}