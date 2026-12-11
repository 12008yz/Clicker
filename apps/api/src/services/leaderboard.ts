import {
  computeActivityScore,
  gameDateFromKey,
  leaderboardPrizesEnabled,
  monthBoundsForNow,
  type ActivityScoreOptions,
  type GameConfigWeights,
  type LeaderboardPeriod,
  type LeaderboardWeekEntry,
  type LeaderboardWeekResponse,
  type WeeklyScoreInput,
  weekBoundsForNow,
} from "@tapforge/shared";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { equippedCosmeticsByUserIds } from "./cosmetics-equipped.js";
import { loadGameConfigWeights } from "./game-config.js";
import { getPendingLeaderboardPrize } from "./leaderboard-prize.js";

/** COPY_GUIDE — блок «Как считается» на вкладке «Топ». */
const WEEK_PRIZE_COPY =
  "Топ‑3 закрытой недели получают призовой кейс во вкладке «Топ» (подарки, Stars, GRAM, Premium, NFT — без золота). Участие автоматическое; ban и античит без приза.";

const MONTH_PRIZE_COPY =
  "Топ‑3 месяца — подарок из витрины вручную. Это не обмен очков. Участие автоматическое; ban и античит без приза.";

const ALL_TIME_FORMULA_NOTE =
  "Рейтинг за всё время — только слава в топе, подарки не разыгрываются.";

export type WeeklyRawRow = {
  userId: string;
  validClicks: number;
  questPoints: number;
  streakDays: number;
  comboTierSum: number;
  banned: boolean;
  fraudSuspect: boolean;
  firstName: string | null;
  username: string | null;
  photoUrl: string | null;
};

/** Имя для топа и публичного профиля — один источник. */
export function displayName(
  row: Pick<WeeklyRawRow, "firstName" | "username">,
): string {
  const first = row.firstName?.trim();
  if (first) return first;
  const user = row.username?.trim();
  if (user) return user.startsWith("@") ? user : `@${user}`;
  return "Игрок";
}

function rankBadge(rank: number): LeaderboardWeekEntry["badge"] {
  if (rank === 1) return "gold";
  if (rank === 2) return "silver";
  if (rank === 3) return "bronze";
  return null;
}

type PeriodAggregateCache = {
  rows: WeeklyRawRow[];
  expiresAt: number;
};

const periodAggregateCaches = new Map<string, PeriodAggregateCache>();
const PERIOD_AGGREGATE_TTL_MS = 45_000;

let lastLeaderboardInvalidateAt = 0;
const LEADERBOARD_INVALIDATE_MIN_MS = 12_000;

/** Сброс агрегатов топа; по умолчанию не чаще раза в 12 с (клики и sync). */
export function invalidateWeekLeaderboardCache(force = false): void {
  const now = Date.now();
  if (!force && now - lastLeaderboardInvalidateAt < LEADERBOARD_INVALIDATE_MIN_MS) {
    return;
  }
  lastLeaderboardInvalidateAt = now;
  periodAggregateCaches.clear();
}

function gameDateRangeWhere(
  periodStart: string | null,
  periodEnd: string | null,
): { gte?: Date; lte?: Date } | undefined {
  if (periodStart == null && periodEnd == null) return undefined;
  const where: { gte?: Date; lte?: Date } = {};
  if (periodStart != null) where.gte = gameDateFromKey(periodStart);
  if (periodEnd != null) where.lte = gameDateFromKey(periodEnd);
  return where;
}

export async function getPeriodRowsCached(
  periodStart: string | null,
  periodEnd: string | null,
): Promise<WeeklyRawRow[]> {
  const cacheKey = `${periodStart ?? "all"}:${periodEnd ?? "all"}`;
  const now = Date.now();
  const hit = periodAggregateCaches.get(cacheKey);
  if (hit && hit.expiresAt > now) {
    return hit.rows;
  }
  const rows = await aggregatePeriodScores(periodStart, periodEnd);
  periodAggregateCaches.set(cacheKey, {
    rows,
    expiresAt: now + PERIOD_AGGREGATE_TTL_MS,
  });
  return rows;
}

/** @deprecated Имя для weekly-snapshot и кланов. */
export async function getWeekRowsCached(
  weekStartKey: string,
  weekEndKey: string,
): Promise<WeeklyRawRow[]> {
  return getPeriodRowsCached(weekStartKey, weekEndKey);
}

export async function aggregatePeriodScores(
  periodStart: string | null,
  periodEnd: string | null,
): Promise<WeeklyRawRow[]> {
  const dateWhere = gameDateRangeWhere(periodStart, periodEnd);
  const gameDateFilter = dateWhere ? { gameDate: dateWhere } : {};

  const [clickRows, questRows, loginRows] = await Promise.all([
    prisma.dailyActivity.groupBy({
      by: ["userId"],
      where: gameDateFilter,
      _sum: { clicks: true, maxComboTier: true },
    }),
    prisma.dailyQuestProgress.groupBy({
      by: ["userId"],
      where: {
        ...gameDateFilter,
        claimedAt: { not: null },
      },
      _sum: { pointsAwarded: true },
    }),
    prisma.dailyLogin.groupBy({
      by: ["userId"],
      where: gameDateFilter,
      _count: { _all: true },
    }),
  ]);

  const userIds = new Set<string>([
    ...clickRows.map((r) => r.userId),
    ...questRows.map((r) => r.userId),
    ...loginRows.map((r) => r.userId),
  ]);
  const users =
    userIds.size === 0
      ? []
      : await prisma.user.findMany({
          where: { id: { in: [...userIds] } },
          select: {
            id: true,
            firstName: true,
            username: true,
            photoUrl: true,
            bannedAt: true,
            fraudSuspect: true,
          },
        });

  const questMap = new Map(questRows.map((r) => [r.userId, r._sum.pointsAwarded ?? 0]));
  const streakMap = new Map(
    userIds.size === 0
      ? []
      : (
          await prisma.profile.findMany({
            where: { userId: { in: [...userIds] } },
            select: { userId: true, streakDays: true },
          })
        ).map((p) => [p.userId, p.streakDays]),
  );
  const clickMap = new Map(
    clickRows.map((r) => [
      r.userId,
      {
        clicks: r._sum.clicks ?? 0,
        comboTierSum: r._sum.maxComboTier ?? 0,
      },
    ]),
  );

  return users
    .map((u) => {
      const click = clickMap.get(u.id);
      const validClicks = click?.clicks ?? 0;
      const comboTierSum = click?.comboTierSum ?? 0;
      const questPoints = questMap.get(u.id) ?? 0;
      const streakDays = streakMap.get(u.id) ?? 0;
      if (
        validClicks === 0 &&
        questPoints === 0 &&
        streakDays === 0 &&
        comboTierSum === 0
      ) {
        return null;
      }
      return {
        userId: u.id,
        validClicks,
        questPoints,
        streakDays,
        comboTierSum,
        banned: u.bannedAt != null,
        fraudSuspect: u.fraudSuspect,
        firstName: u.firstName,
        username: u.username,
        photoUrl: u.photoUrl,
      };
    })
    .filter((r): r is WeeklyRawRow => r != null);
}

export async function aggregateWeekScores(
  weekStartKey: string,
  weekEndKey: string,
): Promise<WeeklyRawRow[]> {
  return aggregatePeriodScores(weekStartKey, weekEndKey);
}

export function scoreFromRow(
  row: WeeklyRawRow,
  weights: Awaited<ReturnType<typeof loadGameConfigWeights>>,
  scoreOptions?: ActivityScoreOptions,
): number {
  const input: WeeklyScoreInput = {
    validClicks: row.validClicks,
    questPoints: row.questPoints,
    streakDays: row.streakDays,
    comboTierSum: row.comboTierSum,
    banned: row.banned,
    fraudSuspect: row.fraudSuspect,
  };
  return computeActivityScore(input, weights, scoreOptions);
}

/** Топ и публичный профиль — очки видны; banned не попадают в список. */
const LEADERBOARD_SCORE_OPTS: ActivityScoreOptions = { forPrize: false };

export type RankedWeeklyRow = {
  row: WeeklyRawRow;
  score: number;
  rank: number;
};

/** Сортировка рейтинга; `scoreOptions` по умолчанию — для призов (fraud = 0). */
export function rankWeeklyRows(
  rows: WeeklyRawRow[],
  weights: GameConfigWeights,
  scoreOptions?: ActivityScoreOptions,
): RankedWeeklyRow[] {
  return rows
    .map((row) => ({ row, score: scoreFromRow(row, weights, scoreOptions) }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.row.userId.localeCompare(b.row.userId))
    .map((item, i) => ({ ...item, rank: i + 1 }));
}

function periodBounds(
  period: LeaderboardPeriod,
  now: Date,
): { periodStart: string | null; periodEnd: string | null } {
  if (period === "month") {
    const { monthStart, monthEnd } = monthBoundsForNow(now, env.GAME_TIMEZONE);
    return { periodStart: monthStart, periodEnd: monthEnd };
  }
  if (period === "all") {
    return { periodStart: null, periodEnd: null };
  }
  const { weekStart, weekEnd } = weekBoundsForNow(now, env.GAME_TIMEZONE);
  return { periodStart: weekStart, periodEnd: weekEnd };
}

export async function getLeaderboard(
  period: LeaderboardPeriod,
  viewerUserId: string,
  limit = 50,
): Promise<LeaderboardWeekResponse> {
  const weights = await loadGameConfigWeights();
  const now = new Date();
  const { periodStart, periodEnd } = periodBounds(period, now);
  const rows = await getPeriodRowsCached(periodStart, periodEnd);
  const prizesEnabled = leaderboardPrizesEnabled(period);
  const { weekStart, weekEnd } = weekBoundsForNow(now, env.GAME_TIMEZONE);

  const ranked = rankWeeklyRows(rows, weights, LEADERBOARD_SCORE_OPTS);

  const viewerFlags = await prisma.user.findUnique({
    where: { id: viewerUserId },
    select: { bannedAt: true, fraudSuspect: true },
  });
  const excludedReason =
    viewerFlags?.bannedAt != null
      ? ("banned" as const)
      : viewerFlags?.fraudSuspect
        ? ("fraud" as const)
        : null;
  const prizeEligible =
    viewerFlags != null &&
    viewerFlags.bannedAt == null &&
    !viewerFlags.fraudSuspect;

  let viewer: LeaderboardWeekResponse["me"] = null;
  const entrySlice = ranked.slice(0, limit);
  const cosmeticsMap = await equippedCosmeticsByUserIds(
    entrySlice.map((item) => item.row.userId),
  );
  const entries: LeaderboardWeekEntry[] = [];

  for (const item of entrySlice) {
    if (item.row.userId === viewerUserId) {
      viewer = { rank: item.rank, score: item.score };
    }
    entries.push({
      userId: item.row.userId,
      rank: item.rank,
      displayName: displayName(item.row),
      score: item.score,
      badge: rankBadge(item.rank),
      photoUrl: item.row.photoUrl,
      equippedCosmetics: cosmeticsMap.get(item.row.userId) ?? [],
    });
  }

  for (const item of ranked.slice(limit)) {
    if (item.row.userId === viewerUserId) {
      viewer = { rank: item.rank, score: item.score };
      break;
    }
  }

  if (!viewer) {
    const raw = rows.find((r) => r.userId === viewerUserId);
    if (raw) {
      const score = scoreFromRow(raw, weights, LEADERBOARD_SCORE_OPTS);
      viewer = { rank: null, score, excludedReason, prizeEligible };
    } else {
      viewer = { rank: null, score: 0, excludedReason, prizeEligible };
    }
  } else {
    viewer = { ...viewer, excludedReason, prizeEligible };
  }

  const pendingLeaderboardPrize =
    period === "week"
      ? await getPendingLeaderboardPrize(viewerUserId)
      : null;

  return {
    period,
    periodStart,
    periodEnd,
    prizesEnabled,
    weekStart,
    weekEnd,
    formula: {
      ...weights,
      note: prizesEnabled
        ? period === "week"
          ? WEEK_PRIZE_COPY
          : MONTH_PRIZE_COPY
        : ALL_TIME_FORMULA_NOTE,
    },
    entries,
    me: viewer,
    pendingLeaderboardPrize,
  };
}

export async function getLeaderboardWeek(
  viewerUserId: string,
  limit = 50,
): Promise<LeaderboardWeekResponse> {
  return getLeaderboard("week", viewerUserId, limit);
}