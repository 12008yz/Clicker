import { gameDateFromKey, weekBoundsForNow } from "@tapforge/shared";
import type { Prisma } from "@prisma/client";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import {
  aggregateWeekScores,
  rankWeeklyRows,
  type WeeklyRawRow,
} from "./leaderboard.js";
import { loadGameConfigWeights } from "./game-config.js";

function previousWeekBounds(now: Date): { weekStart: string; weekEnd: string } {
  const current = weekBoundsForNow(now, env.GAME_TIMEZONE);
  const prevStart = gameDateFromKey(current.weekStart);
  prevStart.setUTCDate(prevStart.getUTCDate() - 7);
  const weekStart = prevStart.toISOString().slice(0, 10);
  const weekEndDate = gameDateFromKey(weekStart);
  weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 6);
  const weekEnd = weekEndDate.toISOString().slice(0, 10);
  return { weekStart, weekEnd };
}

export async function snapshotWeeklyActivity(
  forWeek?: { weekStart: string; weekEnd: string },
): Promise<{ weekStart: string; rows: number }> {
  const bounds = forWeek ?? previousWeekBounds(new Date());
  const weights = await loadGameConfigWeights();
  const rows = await aggregateWeekScores(bounds.weekStart, bounds.weekEnd);

  const ranked = rankWeeklyRows(rows, weights);

  const weekStartDate = gameDateFromKey(bounds.weekStart);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    for (const { row, score, rank } of ranked) {
      await upsertWeeklyRow(tx, row, weekStartDate, score, rank, now);
    }
  });

  return { weekStart: bounds.weekStart, rows: ranked.length };
}

async function upsertWeeklyRow(
  tx: Prisma.TransactionClient,
  row: WeeklyRawRow,
  weekStart: Date,
  activityScore: number,
  rank: number,
  snapshottedAt: Date,
) {
  const data = {
    validClicks: row.validClicks,
    questPoints: row.questPoints,
    loginDays: row.loginDays,
    comboTierSum: row.comboTierSum,
    activityScore,
    rank,
    snapshottedAt,
  };

  await tx.weeklyActivity.upsert({
    where: {
      userId_weekStart: { userId: row.userId, weekStart },
    },
    create: {
      userId: row.userId,
      weekStart,
      ...data,
    },
    update: data,
  });
}