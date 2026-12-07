const SFX = {
  questComplete: "/sfx/quest-complete.ogg",
} as const;

type SfxId = keyof typeof SFX;

const cache = new Map<string, HTMLAudioElement>();

function audioFor(src: string): HTMLAudioElement {
  let el = cache.get(src);
  if (!el) {
    el = new Audio(src);
    cache.set(src, el);
  }
  return el;
}

/** Короткий UI-звук (жест пользователя должен быть недавним). */
export function playSfx(id: SfxId, volume = 0.85): void {
  try {
    const el = audioFor(SFX[id]);
    el.volume = Math.min(1, Math.max(0, volume));
    el.currentTime = 0;
    void el.play().catch(() => {});
  } catch {
    /* WebView / autoplay */
  }
}