import {
  gameDateFromKey,
  gameDateKey,
  STREAK_MIN_CLICKS,
  STREAK_MILESTONES,
} from "@tapforge/shared";
import type { Prisma } from "@prisma/client";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";

const MILESTONE_COSMETICS: Record<number, string> = {
  3: "frame_bronze",
  7: "title_apprentice",
  14: "frame_silver",
  30: "title_master",
  60: "frame_gold",
};

function todayKey(now = new Date()): string {
  return gameDateKey(now, env.GAME_TIMEZONE);
}

function shiftKey(key: string, delta: number): string {
  const d = gameDateFromKey(key);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

async function grantMilestoneCosmetics(
  tx: Prisma.TransactionClient,
  userId: string,
  streakDays: number,
) {
  for (const m of STREAK_MILESTONES) {
    if (streakDays < m) break;
    const cosmeticId = MILESTONE_COSMETICS[m];
    if (!cosmeticId) continue;
    await tx.userCosmetic.upsert({
      where: { userId_cosmeticId: { userId, cosmeticId } },
      create: { userId, cosmeticId },
      update: {},
    });
  }
}

/** День в streak: min кликов за день **или** хотя бы один закрытый квест. */
export async function tryUpdateStreakDay(userId: string, now = new Date()): Promise<void> {
  const key = todayKey(now);
  const gameDate = gameDateFromKey(key);

  const result = await prisma.$transaction(async (tx) => {
    const profile = await tx.profile.findUnique({ where: { userId } });
    if (!profile) return;

    const lastKey = profile.streakLastDate
      ? profile.streakLastDate.toISOString().slice(0, 10)
      : null;
    if (lastKey === key) return;

    const activity = await tx.dailyActivity.findUnique({
      where: { userId_gameDate: { userId, gameDate } },
    });
    const questClaimed = await tx.dailyQuestProgress.count({
      where: { userId, gameDate, claimedAt: { not: null } },
    });

    const qualified =
      (activity?.clicks ?? 0) >= STREAK_MIN_CLICKS || questClaimed > 0;
    if (!qualified) return;

    let streakDays = 1;
    if (lastKey === shiftKey(key, -1)) {
      streakDays = profile.streakDays + 1;
    }

    await tx.profile.update({
      where: { userId },
      data: {
        streakDays,
        streakLastDate: gameDate,
      },
    });

    await grantMilestoneCosmetics(tx, userId, streakDays);

    return streakDays;
  });

  if (typeof result === "number") {
    const { tryRewardReferrerForReferee } = await import("./referral.js");
    await tryRewardReferrerForReferee(userId, result);
  }
}