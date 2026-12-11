import { gameDateFromKey } from "@tapforge/shared";
import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { previousWeekBounds } from "../lib/week-bounds.js";
import {
  aggregateWeekScores,
  rankWeeklyRows,
  type WeeklyRawRow,
} from "./leaderboard.js";
import { loadGameConfigWeights } from "./game-config.js";
import { syncWeeklyPrizeGrantsAfterSnapshot } from "./leaderboard-prize.js";

export async function snapshotWeeklyActivity(
  forWeek?: { weekStart: string; weekEnd: string },
): Promise<{ weekStart: string; rows: number }> {
  const bounds = forWeek ?? previousWeekBounds(new Date());
  const weights = await loadGameConfigWeights();
  const rows = await aggregateWeekScores(bounds.weekStart, bounds.weekEnd);

  const ranked = rankWeeklyRows(rows, weights, { forPrize: false });

  const weekStartDate = gameDateFromKey(bounds.weekStart);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    for (const { row, score, rank } of ranked) {
      await upsertWeeklyRow(tx, row, weekStartDate, score, rank, now);
    }
  });

  await syncWeeklyPrizeGrantsAfterSnapshot(bounds.weekStart, bounds.weekEnd);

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
    // Колонка БД `login_days` (legacy): пишем текущий streak_days на момент среза.
    loginDays: row.streakDays,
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