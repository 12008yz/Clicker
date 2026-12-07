import { publicUrl } from "./publicUrl";

const SFX_PATHS = {
  questComplete: "sfx/quest-complete.ogg",
  caseOpen: "sfx/case-open.mp3",
  caseWin: "sfx/case-win.mp3",
  wheelTick: "sfx/wheel-tick.mp3",
  wheelWin: "sfx/wheel-win.mp3",
} as const;

export type SfxId = keyof typeof SFX_PATHS;

/** Пути в `public/` — для прелоада на сплэше. */
export function sfxAssetPaths(): readonly string[] {
  return Object.values(SFX_PATHS);
}

type PlaySfxOptions = {
  /** Несколько коротких звуков подряд (тики колеса). */
  allowOverlap?: boolean;
};

const cache = new Map<string, HTMLAudioElement>();
const wheelTickPool: HTMLAudioElement[] = [];
let wheelTickPoolCursor = 0;
const WHEEL_TICK_POOL_SIZE = 8;

function sfxUrl(id: SfxId): string {
  return publicUrl(SFX_PATHS[id]);
}

function allSfxUrls(): string[] {
  return [...new Set((Object.keys(SFX_PATHS) as SfxId[]).map(sfxUrl))];
}

function audioFor(url: string): HTMLAudioElement {
  let el = cache.get(url);
  if (!el) {
    el = new Audio(url);
    el.preload = "auto";
    cache.set(url, el);
  }
  return el;
}

function borrowWheelTick(url: string): HTMLAudioElement {
  if (wheelTickPool.length === 0) return new Audio(url);
  const el = wheelTickPool[wheelTickPoolCursor % wheelTickPool.length]!;
  wheelTickPoolCursor += 1;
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

  for (const id of Object.keys(SFX_PATHS) as SfxId[]) {
    audioFor(sfxUrl(id));
  }

  const wheelUrl = sfxUrl("wheelTick");
  if (wheelTickPool.length === 0) {
    for (let i = 0; i < WHEEL_TICK_POOL_SIZE; i += 1) {
      const el = new Audio(wheelUrl);
      el.preload = "auto";
      wheelTickPool.push(el);
    }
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

/** Короткий UI-звук (жест пользователя должен быть недавним). */
export function playSfx(
  id: SfxId,
  volume = 0.85,
  options?: PlaySfxOptions,
): void {
  try {
    const url = sfxUrl(id);
    const el =
      options?.allowOverlap && id === "wheelTick"
        ? borrowWheelTick(url)
        : options?.allowOverlap
          ? new Audio(url)
          : audioFor(url);
    el.volume = Math.min(1, Math.max(0, volume));
    el.currentTime = 0;
    void el.play().catch(() => {});
  } catch {
    /* WebView / autoplay */
  }
}