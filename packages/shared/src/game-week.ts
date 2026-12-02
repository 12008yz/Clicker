import { gameDateFromKey, gameDateKey } from "./game-day.js";

/** Пн=0 … Вс=6. Ключ уже календарный день (`YYYY-MM-DD`), без повторного TZ. */
function weekdayIndex(key: string): number {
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
  const off = weekdayIndex(key);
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
  rank: number;
  displayName: string;
  score: number;
  badge: "gold" | "silver" | "bronze" | null;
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
  } | null;
};