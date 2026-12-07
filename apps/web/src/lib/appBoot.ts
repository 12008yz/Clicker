import type { MeResponse } from "@tapforge/shared";
import { fetchMe, fetchQuestsToday, postSync } from "../api";
import { ensureAppAssetsPreloaded } from "./preloadAssets";

const MIN_SPLASH_MS = 520;

export type AppBootstrapResult = {
  me: MeResponse | null;
  summary: { offline: string; autoclick: string } | null;
  questsClaimable: boolean;
};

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
    ensureAppAssetsPreloaded(),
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