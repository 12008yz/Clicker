import { REWARD_SHOWCASE_SLIDES, type MeResponse } from "@tapforge/shared";
import { fetchMe, fetchQuestsToday, postSync } from "../api";

const MIN_SPLASH_MS = 520;

export type AppBootstrapResult = {
  me: MeResponse | null;
  summary: { offline: string; autoclick: string } | null;
  questsClaimable: boolean;
};

function publicUrl(path: string): string {
  const base = import.meta.env.BASE_URL;
  const file = path.startsWith("/") ? path.slice(1) : path;
  return `${base}${file}`;
}

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = src;
  });
}

async function preloadHomeAssets(): Promise<void> {
  const urls = new Set<string>();
  for (const slide of REWARD_SHOWCASE_SLIDES) {
    if (slide.bannerImage) {
      urls.add(publicUrl(`promo/${slide.bannerImage}`));
    }
  }
  urls.add(publicUrl("icons/tapforge-gold-coin.png"));
  urls.add(publicUrl("forge-hero.jpg"));
  await Promise.all([...urls].map(preloadImage));
}

function waitPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

function minSplashHold(startedAt: number): Promise<void> {
  const left = MIN_SPLASH_MS - (performance.now() - startedAt);
  if (left <= 0) return Promise.resolve();
  return new Promise((resolve) => window.setTimeout(resolve, left));
}

export async function bootstrapAppSession(
  token: string,
): Promise<AppBootstrapResult> {
  const startedAt = performance.now();
  let syncSummary: AppBootstrapResult["summary"] = null;
  let me: MeResponse | null = null;
  let questsClaimable = false;

  const syncTask = postSync(token)
    .then((data) => {
      if (data.showSummary) {
        syncSummary = {
          offline: data.offlineEarned,
          autoclick: data.autoclickEarned,
        };
      }
    })
    .catch(() => {
      /* offline API — продолжаем */
    });

  const questsTask = fetchQuestsToday(token)
    .then((data) => {
      questsClaimable = data.quests.some((q) => q.completed && !q.claimed);
    })
    .catch(() => {
      /* ignore */
    });

  await Promise.all([
    syncTask,
    questsTask,
    preloadHomeAssets(),
    document.fonts?.ready ?? Promise.resolve(),
    minSplashHold(startedAt),
  ]);

  try {
    me = await fetchMe(token);
  } catch {
    me = null;
  }

  await waitPaint();

  return { me, summary: syncSummary, questsClaimable };
}