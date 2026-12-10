import {
  gameDateFromKey,
  gameDateKey,
  weekBoundsForNow,
} from "@tapforge/shared";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";

export type AdminStatsPeriod = "today" | "7d" | "30d";

export type AdminStatsDayPoint = {
  date: string;
  label: string;
  players: number;
  clicks: number;
};

export type AdminStatsSkuRow = {
  sku: string;
  title: string;
  count: number;
  stars: number;
};

export type AdminStatsSourceRow = {
  source: string;
  count: number;
};

export type AdminDashboardStats = {
  period: AdminStatsPeriod;
  periodTitle: string;
  timezone: string;
  generatedAt: string;
  players: {
    total: number;
    notBanned: number;
    newInPeriod: number;
    newPreviousPeriod: number;
    loggedInToday: number;
    clickedInPeriod: number;
    clickedPreviousPeriod: number;
  };
  activity: {
    clicksInPeriod: number;
    clicksPreviousPeriod: number;
    questsClaimedInPeriod: number;
    chartDays: AdminStatsDayPoint[];
  };
  money: {
    completedPurchases: number;
    starsTotal: number;
    completedPreviousPeriod: number;
    starsPreviousPeriod: number;
    pendingPurchases: number;
    topSkus: AdminStatsSkuRow[];
  };
  social: {
    referralsInPeriod: number;
    referralsRewardedInPeriod: number;
    clansTotal: number;
    playersInClans: number;
  };
  loot: {
    winsInPeriod: number;
    vouchersPending: number;
    bySource: AdminStatsSourceRow[];
  };
  week: {
    weekStart: string;
    weekEnd: string;
    playersWithActivity: number;
  };
  season: {
    title: string;
    premiumBuyers: number;
  } | null;
  moderation: {
    banned: number;
    fraudFlagged: number;
    comboAnomalies: number;
  };
};

function shiftGameDateKey(key: string, deltaDays: number): string {
  const d = gameDateFromKey(key);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function periodDays(period: AdminStatsPeriod): number {
  if (period === "today") return 1;
  if (period === "7d") return 7;
  return 30;
}

function periodTitle(period: AdminStatsPeriod): string {
  if (period === "today") return "Сегодня";
  if (period === "7d") return "Последние 7 дней";
  return "Последние 30 дней";
}

/** Начало игровых суток для ключа `YYYY-MM-DD` в `timeZone`. */
function startOfGameDayInstant(key: string, timeZone: string): Date {
  const anchor = Date.parse(`${key}T12:00:00.000Z`);
  let lo = anchor - 48 * 60 * 60 * 1000;
  let hi = anchor + 48 * 60 * 60 * 1000;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const k = gameDateKey(new Date(mid), timeZone);
    if (k < key) lo = mid + 1;
    else hi = mid;
  }
  return new Date(lo);
}

function timestampRangeForGameKeys(
  startKey: string,
  endKey: string,
  timeZone: string,
) {
  const gte = startOfGameDayInstant(startKey, timeZone);
  const lt = startOfGameDayInstant(shiftGameDateKey(endKey, 1), timeZone);
  return { gte, lt };
}

function prismaDateColumnKey(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function shortDayLabel(key: string): string {
  try {
    return new Date(`${key}T12:00:00.000Z`).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "short",
    });
  } catch {
    return key;
  }
}

async function countDistinctClickers(
  start: Date,
  end: Date,
): Promise<number> {
  const rows = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(DISTINCT user_id)::bigint AS count
    FROM daily_activity
    WHERE game_date >= ${start} AND game_date <= ${end} AND clicks > 0
  `;
  return Number(rows[0]?.count ?? 0);
}

async function sumClicks(start: Date, end: Date): Promise<number> {
  const agg = await prisma.dailyActivity.aggregate({
    where: { gameDate: { gte: start, lte: end } },
    _sum: { clicks: true },
  });
  return agg._sum.clicks ?? 0;
}

async function purchasesInRange(gte: Date, lt: Date) {
  const rows = await prisma.purchase.groupBy({
    by: ["sku"],
    where: {
      status: "completed",
      createdAt: { gte, lt },
    },
    _count: { _all: true },
    _sum: { starsAmount: true },
  });
  let count = 0;
  let stars = 0;
  for (const r of rows) {
    count += r._count._all;
    stars += r._sum.starsAmount ?? 0;
  }
  return { count, stars, bySku: rows };
}

async function buildChartDays(
  endKey: string,
  days: number,
): Promise<AdminStatsDayPoint[]> {
  const startKey = shiftGameDateKey(endKey, -(days - 1));
  const start = gameDateFromKey(startKey);
  const end = gameDateFromKey(endKey);

  const [logins, clicks] = await Promise.all([
    prisma.dailyLogin.groupBy({
      by: ["gameDate"],
      where: { gameDate: { gte: start, lte: end } },
      _count: { _all: true },
    }),
    prisma.dailyActivity.groupBy({
      by: ["gameDate"],
      where: { gameDate: { gte: start, lte: end } },
      _sum: { clicks: true },
    }),
  ]);

  const playersByDate = new Map<string, number>();
  for (const row of logins) {
    const key = prismaDateColumnKey(row.gameDate);
    playersByDate.set(key, row._count._all);
  }
  const clicksByDate = new Map<string, number>();
  for (const row of clicks) {
    const key = prismaDateColumnKey(row.gameDate);
    clicksByDate.set(key, row._sum.clicks ?? 0);
  }

  const points: AdminStatsDayPoint[] = [];
  for (let i = 0; i < days; i++) {
    const key = shiftGameDateKey(startKey, i);
    points.push({
      date: key,
      label: shortDayLabel(key),
      players: playersByDate.get(key) ?? 0,
      clicks: clicksByDate.get(key) ?? 0,
    });
  }
  return points;
}

export function parseAdminStatsPeriod(raw: unknown): AdminStatsPeriod {
  if (raw === "today" || raw === "7d" || raw === "30d") return raw;
  return "7d";
}

export async function getAdminDashboardStats(
  period: AdminStatsPeriod,
): Promise<AdminDashboardStats> {
  const tz = env.GAME_TIMEZONE;
  const now = new Date();
  const endKey = gameDateKey(now, tz);
  const days = periodDays(period);
  const startKey = shiftGameDateKey(endKey, -(days - 1));
  const prevEndKey = shiftGameDateKey(startKey, -1);
  const prevStartKey = shiftGameDateKey(prevEndKey, -(days - 1));

  const startDate = gameDateFromKey(startKey);
  const endDate = gameDateFromKey(endKey);
  const prevStartDate = gameDateFromKey(prevStartKey);
  const prevEndDate = gameDateFromKey(prevEndKey);

  const range = timestampRangeForGameKeys(startKey, endKey, tz);
  const prevRange = timestampRangeForGameKeys(prevStartKey, prevEndKey, tz);

  const todayDate = gameDateFromKey(endKey);
  const week = weekBoundsForNow(now, tz);
  const weekStartDate = gameDateFromKey(week.weekStart);

  const chartDays = 14;

  const [
    totalUsers,
    notBanned,
    newInPeriod,
    newPreviousPeriod,
    loggedInToday,
    clickedInPeriod,
    clickedPreviousPeriod,
    clicksInPeriod,
    clicksPreviousPeriod,
    questsClaimedInPeriod,
    chartDaysData,
    moneyNow,
    moneyPrev,
    pendingPurchases,
    referralsInPeriod,
    referralsRewardedInPeriod,
    clansTotal,
    playersInClans,
    winsInPeriod,
    vouchersPending,
    lootBySource,
    weekPlayers,
    banned,
    fraudFlagged,
    comboAnomalies,
    activeSeason,
    catalogRows,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { bannedAt: null } }),
    prisma.user.count({
      where: { createdAt: { gte: range.gte, lt: range.lt } },
    }),
    prisma.user.count({
      where: { createdAt: { gte: prevRange.gte, lt: prevRange.lt } },
    }),
    prisma.dailyLogin.count({ where: { gameDate: todayDate } }),
    countDistinctClickers(startDate, endDate),
    countDistinctClickers(prevStartDate, prevEndDate),
    sumClicks(startDate, endDate),
    sumClicks(prevStartDate, prevEndDate),
    prisma.dailyQuestProgress.count({
      where: {
        claimedAt: { gte: range.gte, lt: range.lt },
      },
    }),
    buildChartDays(endKey, chartDays),
    purchasesInRange(range.gte, range.lt),
    purchasesInRange(prevRange.gte, prevRange.lt),
    prisma.purchase.count({ where: { status: "pending" } }),
    prisma.referral.count({
      where: { createdAt: { gte: range.gte, lt: range.lt } },
    }),
    prisma.referral.count({
      where: { rewardedAt: { gte: range.gte, lt: range.lt } },
    }),
    prisma.clan.count(),
    prisma.clanMember.count(),
    prisma.lootWin.count({
      where: { createdAt: { gte: range.gte, lt: range.lt } },
    }),
    prisma.lootWin.count({
      where: { voucherId: { not: null }, voucherFulfilledAt: null },
    }),
    prisma.lootWin.groupBy({
      by: ["source"],
      where: { createdAt: { gte: range.gte, lt: range.lt } },
      _count: { _all: true },
    }),
    prisma.weeklyActivity.count({
      where: {
        weekStart: weekStartDate,
        activityScore: { gt: 0 },
      },
    }),
    prisma.user.count({ where: { bannedAt: { not: null } } }),
    prisma.user.count({ where: { fraudSuspect: true } }),
    prisma.user.count({ where: { comboAnomalyHits: { gt: 0 } } }),
    prisma.season.findFirst({
      where: {
        active: true,
        startsAt: { lte: now },
        endsAt: { gt: now },
      },
      orderBy: { startsAt: "desc" },
      select: { id: true, title: true },
    }),
    prisma.boostCatalog.findMany({
      select: { sku: true, title: true },
    }),
  ]);

  const seasonPremium = activeSeason
    ? await prisma.userSeasonProgress.count({
        where: { seasonId: activeSeason.id, premiumUnlocked: true },
      })
    : 0;

  const catalogTitle = new Map(
    catalogRows.map((c) => [c.sku, c.title] as const),
  );

  const topSkus: AdminStatsSkuRow[] = moneyNow.bySku
    .map((r) => ({
      sku: r.sku,
      title: catalogTitle.get(r.sku) ?? r.sku,
      count: r._count._all,
      stars: r._sum.starsAmount ?? 0,
    }))
    .sort((a, b) => b.stars - a.stars || b.count - a.count)
    .slice(0, 5);

  const bySource: AdminStatsSourceRow[] = lootBySource
    .map((r) => ({
      source: r.source,
      count: r._count._all,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    period,
    periodTitle: periodTitle(period),
    timezone: tz,
    generatedAt: now.toISOString(),
    players: {
      total: totalUsers,
      notBanned,
      newInPeriod,
      newPreviousPeriod,
      loggedInToday,
      clickedInPeriod,
      clickedPreviousPeriod,
    },
    activity: {
      clicksInPeriod,
      clicksPreviousPeriod,
      questsClaimedInPeriod,
      chartDays: chartDaysData,
    },
    money: {
      completedPurchases: moneyNow.count,
      starsTotal: moneyNow.stars,
      completedPreviousPeriod: moneyPrev.count,
      starsPreviousPeriod: moneyPrev.stars,
      pendingPurchases,
      topSkus,
    },
    social: {
      referralsInPeriod,
      referralsRewardedInPeriod,
      clansTotal,
      playersInClans,
    },
    loot: {
      winsInPeriod,
      vouchersPending,
      bySource,
    },
    week: {
      weekStart: week.weekStart,
      weekEnd: week.weekEnd,
      playersWithActivity: weekPlayers,
    },
    season: activeSeason
      ? { title: activeSeason.title, premiumBuyers: seasonPremium }
      : null,
    moderation: {
      banned,
      fraudFlagged,
      comboAnomalies,
    },
  };
}