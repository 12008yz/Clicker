import type { MeResponse } from "@tapforge/shared";
import { fetchLootStatus, fetchMe, fetchQuestsToday, postSync } from "../api";
import { applySyncToMe } from "./applySyncProfile";
import {
  pickCasesAwaitAvailability,
  type CasesAwaitAvailability,
} from "./casesAwaitPrompt";
import { ensureAppAssetsPreloaded } from "./preloadAssets";

const MIN_SPLASH_MS = 520;

export type AppBootstrapResult = {
  me: MeResponse | null;
  summary: { offline: string; autoclick: string } | null;
  questsClaimable: boolean;
  casesAwait: CasesAwaitAvailability | null;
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

/** `sessionMe` — уже полученный при auth; лишний GET /me после sync не делаем. */
export async function bootstrapAppSession(
  token: string,
  sessionMe: MeResponse | null = null,
): Promise<AppBootstrapResult> {
  const startedAt = performance.now();
  let syncSummary: AppBootstrapResult["summary"] = null;
  let syncPayload: Awaited<ReturnType<typeof postSync>> | null = null;
  let questsClaimable = false;
  let welcomeCaseAvailable = false;
  let lootStatusOk = false;

  const syncTask = postSync(token)
    .then((data) => {
      syncPayload = data;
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

  const lootTask = fetchLootStatus(token)
    .then((data) => {
      welcomeCaseAvailable = data.welcomeCaseAvailable;
      lootStatusOk = true;
    })
    .catch(() => {
      /* ignore */
    });

  await Promise.all([
    syncTask,
    questsTask,
    lootTask,
    ensureAppAssetsPreloaded(),
    minSplashHold(startedAt),
  ]);

  let me: MeResponse | null = sessionMe;
  try {
    if (me && syncPayload) {
      me = applySyncToMe(me, syncPayload);
    } else if (!me) {
      me = await fetchMe(token);
      if (me && syncPayload) {
        me = applySyncToMe(me, syncPayload);
      }
    }
  } catch {
    me = null;
  }

  await waitPaint();

  const casesAwait =
    me && lootStatusOk
      ? pickCasesAwaitAvailability(welcomeCaseAvailable, me.chest)
      : me
        ? pickCasesAwaitAvailability(false, me.chest)
        : null;

  return { me, summary: syncSummary, questsClaimable, casesAwait };
}