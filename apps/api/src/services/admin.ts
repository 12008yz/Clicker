import {
  gameDateFromKey,
  weekBoundsForDateKey,
  weekBoundsForNow,
} from "@tapforge/shared";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { previousWeekBounds } from "../lib/week-bounds.js";
import { aggregateWeekScores, rankWeeklyRows } from "./leaderboard.js";
import { loadGameConfigWeights } from "./game-config.js";

export type WeeklyExportEntry = {
  rank: number;
  userId: string;
  telegramId: string;
  username: string | null;
  firstName: string | null;
  score: number;
  fraudSuspect: boolean;
  banned: boolean;
  giftLogged: boolean;
};

export type WeeklyExportResponse = {
  weekStart: string;
  weekEnd: string;
  source: "snapshot" | "live";
  entries: WeeklyExportEntry[];
};

async function giftLoggedSet(
  weekStart: Date,
  userIds: string[],
): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const rows = await prisma.adminGiftLog.findMany({
    where: { weekStart, userId: { in: userIds } },
    select: { userId: true },
  });
  return new Set(rows.map((r) => r.userId));
}

export async function getWeeklyExport(
  top: number,
  weekStartKey?: string,
): Promise<WeeklyExportResponse> {
  const bounds = weekStartKey
    ? weekBoundsForDateKey(weekStartKey)
    : previousWeekBounds();

  const weekStart = gameDateFromKey(bounds.weekStart);

  const snapshotRows = await prisma.weeklyActivity.findMany({
    where: {
      weekStart,
      activityScore: { gt: 0 },
      user: {
        bannedAt: null,
        fraudSuspect: false,
      },
    },
    orderBy: [{ rank: "asc" }, { activityScore: "desc" }],
    take: top,
    include: {
      user: {
        select: {
          id: true,
          telegramId: true,
          username: true,
          firstName: true,
          bannedAt: true,
          fraudSuspect: true,
        },
      },
    },
  });

  const currentWeek = weekBoundsForNow(new Date(), env.GAME_TIMEZONE);
  const weekClosed = bounds.weekEnd < currentWeek.weekStart;

  if (snapshotRows.length > 0) {
    const userIds = snapshotRows.map((r) => r.userId);
    const gifts = await giftLoggedSet(weekStart, userIds);
    const entries: WeeklyExportEntry[] = snapshotRows
      .filter(
        (r) =>
          r.rank != null &&
          !r.user.bannedAt &&
          !r.user.fraudSuspect &&
          r.activityScore > 0,
      )
      .slice(0, top)
      .map((r) => ({
        rank: r.rank!,
        userId: r.user.id,
        telegramId: r.user.telegramId.toString(),
        username: r.user.username,
        firstName: r.user.firstName,
        score: r.activityScore,
        fraudSuspect: r.user.fraudSuspect,
        banned: r.user.bannedAt != null,
        giftLogged: gifts.has(r.userId),
      }));

    if (entries.length > 0 && (weekClosed || entries.length >= top)) {
      return {
        weekStart: bounds.weekStart,
        weekEnd: bounds.weekEnd,
        source: "snapshot",
        entries,
      };
    }
  }

  const weights = await loadGameConfigWeights();
  const rows = await aggregateWeekScores(bounds.weekStart, bounds.weekEnd);
  const ranked = rankWeeklyRows(rows, weights).slice(0, top);
  const userIds = ranked.map((r) => r.row.userId);
  const gifts = await giftLoggedSet(weekStart, userIds);

  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: {
      id: true,
      telegramId: true,
      username: true,
      firstName: true,
      bannedAt: true,
      fraudSuspect: true,
    },
  });
  const userMap = new Map(users.map((u) => [u.id, u]));

  const entries: WeeklyExportEntry[] = [];
  for (const item of ranked) {
    const u = userMap.get(item.row.userId);
    if (!u || u.bannedAt || u.fraudSuspect) continue;
    entries.push({
      rank: item.rank,
      userId: u.id,
      telegramId: u.telegramId.toString(),
      username: u.username,
      firstName: u.firstName,
      score: item.score,
      fraudSuspect: u.fraudSuspect,
      banned: false,
      giftLogged: gifts.has(u.id),
    });
    if (entries.length >= top) break;
  }

  return {
    weekStart: bounds.weekStart,
    weekEnd: bounds.weekEnd,
    source: "live",
    entries,
  };
}

export async function logGift(input: {
  userId: string;
  weekStart: string;
  note?: string;
}): Promise<{ id: string; userId: string; weekStart: string } | { error: string }> {
  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) return { error: "user_not_found" };

  const { weekStart: weekStartKey } = weekBoundsForDateKey(input.weekStart);
  const weekStart = gameDateFromKey(weekStartKey);
  const existing = await prisma.adminGiftLog.findFirst({
    where: { userId: input.userId, weekStart },
  });
  if (existing) {
    return { error: "already_logged" };
  }

  const row = await prisma.adminGiftLog.create({
    data: {
      userId: input.userId,
      weekStart,
      note: input.note?.trim() || null,
    },
  });

  return {
    id: row.id,
    userId: row.userId,
    weekStart: weekStartKey,
  };
}

export async function banUser(
  userId: string,
): Promise<{ userId: string; bannedAt: string } | { error: string }> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { error: "user_not_found" };

  const bannedAt = user.bannedAt ?? new Date();
  if (!user.bannedAt) {
    await prisma.user.update({
      where: { id: userId },
      data: { bannedAt },
    });
  }

  return { userId, bannedAt: bannedAt.toISOString() };
}

export async function setFraudFlag(
  userId: string,
  fraud: boolean,
): Promise<{ userId: string; fraudSuspect: boolean } | { error: string }> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { error: "user_not_found" };

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { fraudSuspect: fraud },
    select: { id: true, fraudSuspect: true },
  });

  return { userId: updated.id, fraudSuspect: updated.fraudSuspect };
}