import { randomBytes } from "node:crypto";
import {
  gameDateFromKey,
  isWelcomeCaseAvailableToday,
  LEADERBOARD_PRIZE_TOP_N,
  leaderboardPrizeCaseId,
  LOOT_LEADERBOARD_PRIZE_SOURCE,
  parseLeaderboardPrizeRank,
  rollLeaderboardPrize,
  weekBoundsForDateKey,
  weekBoundsForNow,
  type LeaderboardPendingPrize,
  type LeaderboardPrizeOpenResponse,
} from "@tapforge/shared";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { loadGameConfigWeights } from "./game-config.js";
import {
  aggregateWeekScores,
  rankWeeklyRows,
} from "./leaderboard.js";
import { applyLootReward } from "./loot.js";

function secureRnd(): number {
  const buf = randomBytes(6);
  return buf.readUIntBE(0, 6) / 2 ** 48;
}

function isWeekClosed(weekEndKey: string, now = new Date()): boolean {
  const current = weekBoundsForNow(now, env.GAME_TIMEZONE);
  return weekEndKey < current.weekStart;
}

function closedWeekBoundsListing(weeksBack: number, now = new Date()): {
  weekStart: string;
  weekEnd: string;
}[] {
  const current = weekBoundsForNow(now, env.GAME_TIMEZONE);
  const out: { weekStart: string; weekEnd: string }[] = [];
  let cursor = current.weekStart;
  for (let i = 0; i < weeksBack; i++) {
    const prevStart = gameDateFromKey(cursor);
    prevStart.setUTCDate(prevStart.getUTCDate() - 7);
    const weekStart = prevStart.toISOString().slice(0, 10);
    const bounds = weekBoundsForDateKey(weekStart);
    if (!isWeekClosed(bounds.weekEnd, now)) break;
    out.push(bounds);
    cursor = weekStart;
  }
  return out;
}

export async function ensureWeeklyPrizeGrantsForWeek(
  weekStartKey: string,
  weekEndKey: string,
): Promise<void> {
  if (!isWeekClosed(weekEndKey)) return;

  const weights = await loadGameConfigWeights();
  const rows = await aggregateWeekScores(weekStartKey, weekEndKey);
  const ranked = rankWeeklyRows(rows, weights, { forPrize: true }).slice(
    0,
    LEADERBOARD_PRIZE_TOP_N,
  );
  const targetCount = ranked.length;
  if (targetCount === 0) return;

  const weekStart = gameDateFromKey(weekStartKey);
  const existing = await prisma.leaderboardPrizeGrant.count({
    where: { period: "week", weekStart },
  });
  if (existing >= targetCount) return;

  for (const item of ranked) {
    const rank = parseLeaderboardPrizeRank(item.rank);
    if (rank == null) continue;
    await prisma.leaderboardPrizeGrant.upsert({
      where: {
        userId_period_weekStart: {
          userId: item.row.userId,
          period: "week",
          weekStart,
        },
      },
      create: {
        userId: item.row.userId,
        period: "week",
        weekStart,
        rank,
      },
      update: {},
    });
  }
}

export async function syncWeeklyPrizeGrantsAfterSnapshot(
  weekStartKey: string,
  weekEndKey: string,
): Promise<void> {
  await ensureWeeklyPrizeGrantsForWeek(weekStartKey, weekEndKey);
}

async function ensureRecentClosedWeekGrants(): Promise<void> {
  const weeks = closedWeekBoundsListing(12);
  for (const w of weeks) {
    await ensureWeeklyPrizeGrantsForWeek(w.weekStart, w.weekEnd);
  }
}

export async function getPendingLeaderboardPrize(
  userId: string,
): Promise<LeaderboardPendingPrize | null> {
  await ensureRecentClosedWeekGrants();

  const grant = await prisma.leaderboardPrizeGrant.findFirst({
    where: {
      userId,
      period: "week",
      openedAt: null,
    },
    orderBy: { weekStart: "desc" },
  });

  if (!grant) return null;

  const weekStartKey = grant.weekStart.toISOString().slice(0, 10);
  const { weekEnd } = weekBoundsForDateKey(weekStartKey);
  if (!isWeekClosed(weekEnd)) return null;

  const rank = parseLeaderboardPrizeRank(grant.rank);
  if (rank == null) return null;

  return {
    weekStart: weekStartKey,
    weekEnd,
    rank,
    caseId: leaderboardPrizeCaseId(rank),
  };
}

export async function openLeaderboardPrize(
  userId: string,
  weekStartKey: string,
): Promise<LeaderboardPrizeOpenResponse | { error: string }> {
  const bounds = weekBoundsForDateKey(weekStartKey);
  if (!isWeekClosed(bounds.weekEnd)) {
    return { error: "week_not_closed" };
  }

  await ensureWeeklyPrizeGrantsForWeek(bounds.weekStart, bounds.weekEnd);

  try {
    return await prisma.$transaction(async (tx) => {
      const weekStart = gameDateFromKey(weekStartKey);
      const grant = await tx.leaderboardPrizeGrant.findUnique({
        where: {
          userId_period_weekStart: {
            userId,
            period: "week",
            weekStart,
          },
        },
      });

      if (!grant) throw new Error("no_prize");
      if (grant.openedAt) throw new Error("already_opened");

      const rank = parseLeaderboardPrizeRank(grant.rank);
      if (rank == null) throw new Error("invalid_grant");

      const reward = rollLeaderboardPrize(rank, secureRnd);

      await tx.leaderboardPrizeGrant.update({
        where: { id: grant.id },
        data: { openedAt: new Date() },
      });

      const profile = await applyLootReward(
        tx,
        userId,
        LOOT_LEADERBOARD_PRIZE_SOURCE,
        0,
        reward,
      );

      const welcomeRow = await tx.profile.findUniqueOrThrow({
        where: { userId },
        select: { welcomeCaseOpenedAt: true },
      });
      const welcomeCaseAvailable = isWelcomeCaseAvailableToday(
        welcomeRow.welcomeCaseOpenedAt,
      );

      return {
        weekStart: weekStartKey,
        rank,
        caseId: leaderboardPrizeCaseId(rank),
        reward,
        coinsSpent: 0 as const,
        welcomeCaseAvailable,
        profile,
      } satisfies LeaderboardPrizeOpenResponse;
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (
      msg === "no_prize" ||
      msg === "already_opened" ||
      msg === "invalid_grant"
    ) {
      return { error: msg };
    }
    return { error: "open_failed" };
  }
}
