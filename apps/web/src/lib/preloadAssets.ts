import { REWARD_SHOWCASE_SLIDES } from "@tapforge/shared";
import { cosmeticPublicPreloadPaths } from "./cosmeticFrames";
import { publicUrl } from "./publicUrl";
import { preloadAllSfx, sfxAssetPaths } from "./sfx";

/** Статика, нужная до первого экрана и лавки (кейсы / колесо / звуки). */
const STATIC_IMAGE_PATHS = [
  "icons/tapforge-gold-coin.png",
  "forge-hero.jpg",
  "promo/case-welcome.png",
  "promo/case-premium-nobg.png",
  ...cosmeticPublicPreloadPaths(),
] as const;

function showcaseImagePaths(): string[] {
  const paths: string[] = [];
  for (const slide of REWARD_SHOWCASE_SLIDES) {
    if (slide.bannerImage) {
      paths.push(`promo/${slide.bannerImage}`);
    }
  }
  return paths;
}

/** Полный список того, что качаем на сплэше (для отладки и прогресса). */
export function appPreloadManifest(): {
  images: string[];
  sounds: readonly string[];
} {
  return {
    images: [...STATIC_IMAGE_PATHS, ...showcaseImagePaths()],
    sounds: sfxAssetPaths(),
  };
}

export type PreloadProgress = { done: number; total: number };

type ProgressListener = (progress: PreloadProgress) => void;

let preloadPromise: Promise<void> | null = null;
let progressListeners = new Set<ProgressListener>();

function emitProgress(done: number, total: number) {
  const progress = { done, total };
  for (const listener of progressListeners) {
    listener(progress);
  }
}

function preloadImage(path: string): Promise<void> {
  const src = publicUrl(path);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => {
      if (import.meta.env.DEV) {
        console.warn("[preload] image failed:", path, src);
      }
      resolve();
    };
    img.src = src;
  });
}

async function runAppPreload(): Promise<void> {
  const showcase = showcaseImagePaths();
  const criticalImages = [...STATIC_IMAGE_PATHS];
  const deferredImages = showcase;
  const { sounds } = appPreloadManifest();
  const splashTotal = criticalImages.length + sounds.length;
  let done = 0;
  const step = () => {
    done += 1;
    emitProgress(Math.min(done, splashTotal), splashTotal);
  };

  emitProgress(0, splashTotal);

  const imageJobs = criticalImages.map((path) => preloadImage(path).then(step));
  const sfxJob = preloadAllSfx().then(() => {
    for (let i = 0; i < sounds.length; i += 1) step();
  });

  await Promise.all([...imageJobs, sfxJob]);

  void Promise.all(deferredImages.map((path) => preloadImage(path)));

  try {
    await document.fonts?.ready;
  } catch {
    /* ignore */
  }

  emitProgress(splashTotal, splashTotal);
}

/** Один раз качает всё на сплэше; повторные вызовы — тот же promise. */
export function ensureAppAssetsPreloaded(): Promise<void> {
  if (!preloadPromise) {
    preloadPromise = runAppPreload().catch((err) => {
      console.warn("[preload] assets failed", err);
      preloadPromise = null;
    });
  }
  return preloadPromise;
}

export function subscribeAppPreloadProgress(
  listener: ProgressListener,
): () => void {
  progressListeners.add(listener);
  return () => {
    progressListeners.delete(listener);
  };
}