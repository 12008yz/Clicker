import { gameDateFromKey, gameDateKey } from "./game-day.js";
import type { LeaderboardPendingPrize } from "./leaderboard-prize.js";
import type { EquippedCosmeticView } from "./player.js";

/** Пн=0 … Вс=6. Ключ `YYYY-MM-DD` (полдень UTC в хранилище). */
export function gameWeekdayIndex(key: string): number {
  const utcDay = gameDateFromKey(key).getUTCDay();
  return utcDay === 0 ? 6 : utcDay - 1;
}

function shiftGameDateKey(key: string, deltaDays: number): string {
  const d = gameDateFromKey(key);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export type WeekBounds = {
  weekStart: string;
  weekEnd: string;
};

/** Игровая неделя, в которую попадает календарный день `YYYY-MM-DD`. */
export function weekBoundsForDateKey(key: string): WeekBounds {
  const off = gameWeekdayIndex(key);
  const weekStart = shiftGameDateKey(key, -off);
  const weekEnd = shiftGameDateKey(weekStart, 6);
  return { weekStart, weekEnd };
}

/** Игровая неделя рейтинга: понедельник … воскресенье. */
export function weekBoundsForNow(
  now: Date,
  timeZone = "Europe/Moscow",
): WeekBounds {
  return weekBoundsForDateKey(gameDateKey(now, timeZone));
}

export type MonthBounds = {
  monthStart: string;
  monthEnd: string;
};

/** Календарный месяц в игровом часовом поясе (1‑е … последний день). */
export function monthBoundsForNow(
  now: Date,
  timeZone = "Europe/Moscow",
): MonthBounds {
  const key = gameDateKey(now, timeZone);
  const monthStart = `${key.slice(0, 7)}-01`;
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7));
  const lastDay = new Date(Date.UTC(year, month, 0));
  const monthEnd = lastDay.toISOString().slice(0, 10);
  return { monthStart, monthEnd };
}

export type LeaderboardPeriod = "week" | "month" | "all";

export function parseLeaderboardPeriod(
  raw: string | undefined,
): LeaderboardPeriod {
  if (raw === "month" || raw === "all") return raw;
  return "week";
}

export function leaderboardPrizesEnabled(period: LeaderboardPeriod): boolean {
  return period === "week" || period === "month";
}

export type LeaderboardWeekEntry = {
  userId: string;
  rank: number;
  displayName: string;
  score: number;
  badge: "gold" | "silver" | "bronze" | null;
  photoUrl?: string | null;
  equippedCosmetics?: EquippedCosmeticView[];
};

export type LeaderboardWeekResponse = {
  period: LeaderboardPeriod;
  /** null для «всё время». */
  periodStart: string | null;
  periodEnd: string | null;
  prizesEnabled: boolean;
  weekStart: string;
  weekEnd: string;
  formula: {
    wClicks: number;
    wQuests: number;
    wStreak: number;
    wCombo: number;
    streakCap: number;
    note: string;
  };
  entries: LeaderboardWeekEntry[];
  /** Незабранный кейс топ‑3 за закрытую неделю (вкладка «Неделя»). */
  pendingLeaderboardPrize?: LeaderboardPendingPrize | null;
  me: {
    rank: number | null;
    score: number;
    /** Топ‑3 / weekly export — fraud и banned не участвуют. */
    prizeEligible?: boolean;
    /** Только для себя: приз недоступен, место в топе может быть. */
    excludedReason?: "fraud" | "banned" | null;
  } | null;
};