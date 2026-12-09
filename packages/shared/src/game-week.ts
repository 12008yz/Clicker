import { gameDateFromKey, gameDateKey } from "./game-day.js";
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
  me: {
    rank: number | null;
    score: number;
    /** Топ‑3 / weekly export — fraud и banned не участвуют. */
    prizeEligible?: boolean;
    /** Только для себя: приз недоступен, место в топе может быть. */
    excludedReason?: "fraud" | "banned" | null;
  } | null;
};