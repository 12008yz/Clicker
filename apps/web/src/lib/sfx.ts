import { publicUrl } from "./publicUrl";

const SFX_PATHS = {
  questComplete: "sfx/quest-complete.ogg",
  caseOpen: "sfx/case-open.mp3",
  wheelWin: "sfx/wheel-win.mp3",
} as const;

export type SfxId = keyof typeof SFX_PATHS;

/** Пути в `public/` — для прелоада на сплэше. */
export function sfxAssetPaths(): readonly string[] {
  return Object.values(SFX_PATHS);
}

const POOL_SIZE = 4;
const pools = new Map<string, HTMLAudioElement[]>();
const poolCursors = new Map<string, number>();

function sfxUrl(id: SfxId): string {
  return publicUrl(SFX_PATHS[id]);
}

function allSfxUrls(): string[] {
  return [...new Set((Object.keys(SFX_PATHS) as SfxId[]).map(sfxUrl))];
}

function ensurePool(url: string): HTMLAudioElement[] {
  let pool = pools.get(url);
  if (!pool) {
    pool = Array.from({ length: POOL_SIZE }, () => {
      const el = new Audio(url);
      el.preload = "auto";
      return el;
    });
    pools.set(url, pool);
    poolCursors.set(url, 0);
  }
  return pool;
}

/** Один инстанс из пула — повторные play() на одном Audio в WebView часто ломаются. */
function borrowAudio(url: string): HTMLAudioElement {
  const pool = ensurePool(url);
  const cursor = poolCursors.get(url) ?? 0;
  const el = pool[cursor % pool.length]!;
  poolCursors.set(url, cursor + 1);
  try {
    el.pause();
    el.currentTime = 0;
  } catch {
    /* seek while not ready */
  }
  return el;
}

function preloadOne(url: string): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };

    const el = new Audio();
    el.preload = "auto";
    el.addEventListener("canplaythrough", finish, { once: true });
    el.addEventListener("error", finish, { once: true });
    el.src = url;
    void el.load();

    void fetch(url)
      .then((res) => (res.ok ? res.blob() : undefined))
      .catch(() => undefined)
      .finally(finish);

    window.setTimeout(finish, 12_000);
  });
}

let preloadPromise: Promise<void> | null = null;

async function preloadAllSfxOnce(): Promise<void> {
  const urls = allSfxUrls();
  await Promise.all(urls.map((url) => preloadOne(url)));
  for (const url of urls) {
    ensurePool(url);
  }
}

/** Скачать и прогреть все SFX (сплэш + ранний старт в main). Повторный вызов — тот же promise. */
export function preloadAllSfx(): Promise<void> {
  if (!preloadPromise) {
    preloadPromise = preloadAllSfxOnce().catch(() => {
      preloadPromise = null;
    });
  }
  return preloadPromise;
}

/** Остановить все звуки из пула (новый спин / закрытие оверлея). */
export function stopAllSfx(): void {
  for (const pool of pools.values()) {
    for (const el of pool) {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        /* ignore */
      }
    }
  }
}

/** Короткий UI-звук (жест пользователя должен быть недавним). */
export function playSfx(id: SfxId, volume = 0.85): void {
  try {
    const url = sfxUrl(id);
    const el = borrowAudio(url);
    el.volume = Math.min(1, Math.max(0, volume));
    void el.play().catch(() => {});
  } catch {
    /* WebView / autoplay */
  }
}